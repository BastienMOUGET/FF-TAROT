; =====================================================
; PABB90 — Inno Setup script (100% natif, pas de PowerShell)
; =====================================================
; Compile via :
;   iscc /DAppVersion=2.0.4 setup.iss
; (la CI passe la version via /DAppVersion=...)
;
; Le .exe résultant fait tout :
;   - extrait les fichiers dans C:\PABB90 (modifiable au wizard)
;   - installe Node.js LTS (MSI officiel téléchargé) si absent
;   - installe MariaDB Server (MSI officiel téléchargé) si absent
;   - génère un mot de passe DB et un secret JWT aléatoires
;   - crée la base + utilisateur fft_user
;   - sert le binaire back AM + le front Angular pré-buildé (plus de Node back)
;   - enregistre server.exe comme service Windows NATIF (sc create, sans NSSM)
;   - démarre le service immédiatement
;   - crée les raccourcis Menu Démarrer + Bureau
;   - propose d'ouvrir le navigateur à la fin

; --- VERSIONING ---
; Source unique de vérité : le tag git (ex : v3.0.17).
; Flow :
;   1. La CI (release.yml) extrait : version=${GITHUB_REF_NAME#v}
;   2. Elle compile en passant : iscc /DAppVersion=3.0.17 setup.iss
;   3. /D définit AppVersion AVANT lecture du script -> #ifndef est skip
;   4. Le .exe résultant s'appelle pabb90-3.0.17-setup.exe et toutes
;      les références {#AppVersion} dans [Setup]/[Files]/etc. portent 3.0.17
;
; En compilation locale (test du script sans la CI), on retombe sur le
; placeholder "0.0.0-dev" pour que ça fonctionne quand même. Pour
; tester avec une vraie version : iscc /DAppVersion=3.0.17 setup.iss
#ifndef AppVersion
  #define AppVersion "0.0.0-dev"
#endif

[Setup]
AppId={{2402B3E5-9D93-41BB-A8A2-9E2D3B3F35AB}}
AppName=PABB90
AppVersion={#AppVersion}
AppPublisher=PABB90
DefaultDirName={sd}\PABB90
DefaultGroupName=PABB90
DisableProgramGroupPage=yes
LicenseFile=..\LICENSE
PrivilegesRequired=admin
OutputBaseFilename=pabb90-{#AppVersion}-setup
OutputDir=output
Compression=lzma2/ultra
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayName=PABB90 {#AppVersion}
ChangesEnvironment=no
MinVersion=10.0

[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"

[Tasks]
Name: "desktopicon"; Description: "Créer un raccourci sur le Bureau"; \
  GroupDescription: "Raccourcis :"; Flags: checkedonce

[Files]
; Binaire back Amalgame (la CI le build sur Windows — server.exe — et le place
; à la racine du repo AVANT `iscc`). C'est un vrai service Windows grâce au
; dispatcher SCM d'amalgame-service : plus besoin de NSSM ni de Node back.
Source: "..\server.exe"; DestDir: "{app}"; Flags: ignoreversion
; DLL runtime requises par server.exe (libmariadb, openssl, gc…), collectées
; par build.ps1 (objdump) → app auto-suffisante, aucune dépendance système.
Source: "..\windows-dll\*.dll"; DestDir: "{app}"; Flags: ignoreversion
; Migrations SQL, appliquees dans l'ordre par RunMigrations (voir [Code]).
; Remplacent l'ancien db.sql, qui commencait par des DROP TABLE et effacait
; donc les donnees du club a chaque reinstallation.
Source: "..\migrations\*.sql"; DestDir: "{app}\migrations"; Flags: ignoreversion

; Front : bundle Angular pré-buildé (servi par le binaire ; plus de npm build)
Source: "..\frontend\public\*"; DestDir: "{app}\frontend\public"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\frontend\dist\*"; DestDir: "{app}\frontend\dist"; Flags: ignoreversion recursesubdirs createallsubdirs

; Doc
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\INSTALL.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\ROADMAP.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\PABB90"; Filename: "http://localhost:3000"; \
  IconFilename: "{app}\frontend\public\favicon.ico"; \
  Comment: "Ouvrir l'interface PABB90 (le service tourne en arrière-plan en permanence)"
Name: "{group}\Démarrer le service PABB90"; Filename: "{sys}\net.exe"; \
  Parameters: "start PABB90"; Flags: runminimized
Name: "{group}\Arrêter le service PABB90"; Filename: "{sys}\net.exe"; \
  Parameters: "stop PABB90"; Flags: runminimized
Name: "{group}\Désinstaller PABB90"; Filename: "{uninstallexe}"
Name: "{commondesktop}\PABB90"; Filename: "http://localhost:3000"; \
  IconFilename: "{app}\frontend\public\favicon.ico"; \
  Comment: "Ouvrir l'interface PABB90"; Tasks: desktopicon

[Run]
; Saisie des tables sur téléphone (migration 015) : les téléphones du Wi-Fi
; de la salle doivent joindre server.exe. Règle du pare-feu Windows pour le
; programme (quel que soit le port), recréée à chaque installation pour ne
; pas s'empiler.
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""PABB90"""; \
  Flags: runhidden waituntilterminated
Filename: "{sys}\netsh.exe"; \
  Parameters: "advfirewall firewall add rule name=""PABB90"" dir=in action=allow program=""{app}\server.exe"" enable=yes profile=any"; \
  Flags: runhidden waituntilterminated
; Lancer le navigateur après install (case cochée par défaut, masquable en mode silencieux)
Filename: "http://localhost:3000"; \
  Description: "Ouvrir PABB90 dans le navigateur"; \
  Flags: shellexec postinstall skipifsilent

[UninstallRun]
; Stopper et supprimer le service natif avant désinstallation des fichiers
Filename: "{sys}\sc.exe"; Parameters: "stop PABB90"; \
  Flags: runhidden; RunOnceId: "StopPabb90Service"
Filename: "{sys}\sc.exe"; Parameters: "delete PABB90"; \
  Flags: runhidden; RunOnceId: "RemovePabb90Service"
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""PABB90"""; \
  Flags: runhidden; RunOnceId: "RemovePabb90Firewall"

[UninstallDelete]
Type: files; Name: "{app}\.env"

; ====================================================================
; CODE PASCAL — toute la logique d'install runtime
; ====================================================================

[Code]
const
  CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

  // --- Packages externes : téléchargement direct des MSI officiels ---
  // On NE passe PLUS par winget : l'alias winget.exe (WindowsApps) est un
  // reparse-point par-utilisateur qui échoue quand l'installeur tourne élevé
  // en admin (PrivilegesRequired=admin). On télécharge donc les MSI officiels
  // et on les installe via msiexec en silencieux. Versions épinglées =
  // installs déterministes et empreintes SHA256 vérifiables.
  //
  // Pour bumper une version : récupérer l'URL + le sha256 officiel
  //   Node    : https://nodejs.org/dist/vX.Y.Z/SHASUMS256.txt (ligne x64.msi)
  //   MariaDB : https://downloads.mariadb.org/rest-api/mariadb/X.Y.Z/
  NODE_MSI_URL    = 'https://nodejs.org/dist/v20.20.2/node-v20.20.2-x64.msi';
  NODE_MSI_SHA256 = '9a283dcdb771793d6492235e81f3fc80048db8a37497a0af87b0a9f450d10fa6';

  MARIADB_VERSION    = '11.8';  // doit matcher un cas de FindMysqlExe()
  MARIADB_MSI_URL    = 'https://archive.mariadb.org/mariadb-11.8.8/winx64-packages/mariadb-11.8.8-winx64.msi';
  MARIADB_MSI_SHA256 = '42ee5ab1609031bed58bf19876000fd6c13aca4878126faabc1da490d1fe9ce2';

var
  ProgressPage: TOutputProgressWizardPage;
  DbPassword: String;
  JwtSecret: String;
  MariaRootPassword: String;  { mot de passe root fixé quand NOUS installons MariaDB }
  MariaWeInstalled: Boolean;  { True si l'installeur a installé MariaDB (sinon préexistant) }

{ ----- Helpers ----- }

function GenerateRandomPassword(Len: Integer): String;
var
  i: Integer;
begin
  Result := '';
  for i := 1 to Len do
    Result := Result + CHARS[Random(Length(CHARS)) + 1];
end;

function FindNodeExe(): String;
var
  Path: String;
begin
  Path := ExpandConstant('{commonpf64}\nodejs\node.exe');
  if FileExists(Path) then begin Result := Path; Exit; end;
  Path := ExpandConstant('{commonpf32}\nodejs\node.exe');
  if FileExists(Path) then begin Result := Path; Exit; end;
  Path := 'C:\Program Files\nodejs\node.exe';
  if FileExists(Path) then begin Result := Path; Exit; end;
  Path := 'C:\Program Files (x86)\nodejs\node.exe';
  if FileExists(Path) then begin Result := Path; Exit; end;
  Result := '';
end;

function CheckMariaDBVersion(const Version: String): String;
var
  Base: String;
begin
  // MariaDB 11.x livre 'mariadb.exe' (et garde 'mysql.exe' en compat). On
  // teste les deux pour ne dépendre d'aucune des deux conventions.
  Base := 'C:\Program Files\MariaDB ' + Version + '\bin\';
  if FileExists(Base + 'mariadb.exe') then Result := Base + 'mariadb.exe'
  else if FileExists(Base + 'mysql.exe') then Result := Base + 'mysql.exe'
  else Result := '';
end;

function FindMysqlExe(): String;
begin
  // Scan des versions MariaDB Windows installées (du plus récent au plus ancien)
  Result := CheckMariaDBVersion('12.0'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.8'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.7'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.6'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.5'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.4'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.3'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('11.2'); if Result <> '' then Exit;
  Result := CheckMariaDBVersion('10.11'); if Result <> '' then Exit;
  Result := '';
end;

function FindMysqlDumpExe(): String;
var
  Base, Client: String;
begin
  // mysqldump vit dans le meme bin\ que le client : on part de celui qu'on a
  // deja trouve plutot que de rescanner les versions. MariaDB 11.x livre
  // 'mariadb-dump.exe' et garde 'mysqldump.exe' en compat.
  Result := '';
  Client := FindMysqlExe();
  if Client = '' then Exit;
  Base := ExtractFilePath(Client);
  if FileExists(Base + 'mariadb-dump.exe') then Result := Base + 'mariadb-dump.exe'
  else if FileExists(Base + 'mysqldump.exe') then Result := Base + 'mysqldump.exe';
end;

function ExecAndWait(const Cmd, Params, WorkDir: String;
                    var ExitCode: Integer): Boolean;
begin
  Result := Exec(Cmd, Params, WorkDir, SW_HIDE, ewWaitUntilTerminated, ExitCode);
end;

function ExecCmdShell(const CmdLine, WorkDir: String;
                     var ExitCode: Integer): Boolean;
begin
  // IMPORTANT : on entoure toute la commande d'une paire de guillemets externe.
  // Quand CmdLine commence par un chemin d'exe entre guillemets (avec espaces,
  // ex. "C:\Program Files\MariaDB 11.8\bin\mariadb.exe") ET contient des
  // redirections (< > 2>&1), cmd.exe retire le 1er et le dernier guillemet de
  // la ligne, ce qui casse le chemin de l'exe. Le wrap externe absorbe ce
  // retrait et préserve les guillemets internes (cf. `cmd /?`).
  Result := Exec(ExpandConstant('{cmd}'), '/c "' + CmdLine + '"', WorkDir,
                 SW_HIDE, ewWaitUntilTerminated, ExitCode);
end;

procedure SetProgress(const Msg: String);
begin
  if ProgressPage <> nil then
  begin
    ProgressPage.SetText(Msg, '');
    ProgressPage.Show;
  end;
  Log('[PABB90] ' + Msg);
end;

// ---------------------------------------------------------------------------
// ARRET DU SERVICE AVANT L'EXTRACTION
// ---------------------------------------------------------------------------
// Une mise a jour par-dessus echouait une fois sur deux sur :
//   « DeleteFile a echoue ; code 5. Acces refuse. » -> C:\PABB90\server.exe
// Cause : le service PABB90 tournait encore pendant la copie des fichiers, et
// Windows refuse de remplacer le binaire d'un processus vivant. Le seul
// `sc stop` du script vivait dans InstallService(), qui s'execute en
// ssPostInstall -- donc APRES l'extraction. Le beau-pere s'en sortait en
// relancant : la tentative avortee avait laisse le service arrete.
//
// PrepareToInstall s'execute AVANT le premier fichier copie : c'est ici que
// l'arret doit avoir lieu (retour terrain n°16).

// Suffixe des binaires mis de cote. Un seul joker en tete et une extension
// fixe : FindFirst le gere sans surprise.
const
  OLD_SUFFIX = '.pabb90old';

function StampNow(): String;
begin
  Result := GetDateTimeString('yyyymmddhhnnss', #0, #0);
end;

// Supprime les binaires mis de cote par une installation precedente. Appele
// avant l'extraction ET apres le demarrage du service : au premier passage
// les fichiers de la veille partent, au second ceux qu'on vient de mettre de
// cote, une fois le nouveau service en place et les verrous relaches.
procedure PurgeOldBinaries(const AppDir: String);
var
  FindRec: TFindRec;
  Gone, Left: Integer;
begin
  Gone := 0;
  Left := 0;
  if FindFirst(AppDir + '\*' + OLD_SUFFIX, FindRec) then
  try
    repeat
      if DeleteFile(AppDir + '\' + FindRec.Name) then
        Gone := Gone + 1
      else
        Left := Left + 1;
    until not FindNext(FindRec);
  finally
    FindClose(FindRec);
  end;
  if (Gone > 0) or (Left > 0) then
    Log('[PABB90] Purge des anciens binaires : ' + IntToStr(Gone) +
        ' supprime(s), ' + IntToStr(Left) + ' encore verrouille(s)');
end;

// Windows refuse de SUPPRIMER un binaire en cours d'execution, mais accepte
// de le RENOMMER : l'entree de repertoire bouge, le processus garde son
// handle. C'est le filet de securite quand le service n'a pas voulu
// s'arreter — l'extraction ecrit alors un server.exe tout neuf a cote.
procedure MoveBinariesAside(const AppDir, Stamp: String);
var
  FindRec: TFindRec;
  ExePath: String;
  Moved: Integer;
begin
  Moved := 0;
  ExePath := AppDir + '\server.exe';
  if FileExists(ExePath) then
    if RenameFile(ExePath, ExePath + '.' + Stamp + OLD_SUFFIX) then
      Moved := Moved + 1
    else
      Log('[PABB90] server.exe : renommage refuse');
  // Les DLL runtime sont chargees par ce meme processus, donc verrouillees
  // de la meme facon.
  if FindFirst(AppDir + '\*.dll', FindRec) then
  try
    repeat
      if RenameFile(AppDir + '\' + FindRec.Name,
                    AppDir + '\' + FindRec.Name + '.' + Stamp + OLD_SUFFIX) then
        Moved := Moved + 1;
    until not FindNext(FindRec);
  finally
    FindClose(FindRec);
  end;
  Log('[PABB90] ' + IntToStr(Moved) + ' fichier(s) mis de cote avant extraction');
end;

function ServiceIsStopped(const Sc: String): Boolean;
var
  ExitCode: Integer;
begin
  // findstr sort 0 si l'etat STOPPED apparait dans la sortie de sc query.
  Result := ExecCmdShell('"' + Sc + '" query PABB90 | findstr /C:"STOPPED"',
                         '', ExitCode) and (ExitCode = 0);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Sc, AppDir: String;
  ExitCode, I: Integer;
begin
  Result := '';
  Sc := ExpandConstant('{sys}\sc.exe');
  AppDir := ExpandConstant('{app}');

  // Restes d'une installation precedente qui n'avait pas pu les supprimer.
  PurgeOldBinaries(AppDir);

  // Service absent (premiere installation) : sc query sort 1060, rien a faire.
  if not (Exec(Sc, 'query PABB90', '', SW_HIDE, ewWaitUntilTerminated, ExitCode)
          and (ExitCode = 0)) then
  begin
    Log('[PABB90] Pas de service PABB90 existant : installation neuve');
    Exit;
  end;

  SetProgress('Arret du service PABB90 avant mise a jour...');
  Exec(Sc, 'stop PABB90', '', SW_HIDE, ewWaitUntilTerminated, ExitCode);

  // `sc stop` rend la main aussitot, sans attendre l'arret effectif : on
  // attend nous-memes, jusqu'a 15 secondes.
  for I := 1 to 30 do
  begin
    if ServiceIsStopped(Sc) then Break;
    Sleep(500);
  end;

  if ServiceIsStopped(Sc) then
  begin
    Log('[PABB90] Service arrete, les fichiers peuvent etre remplaces');
    // Le SCM a lache le handle, mais le processus peut survivre une fraction
    // de seconde : on laisse Windows liberer le verrou.
    Sleep(1000);
    Exit;
  end;

  // Le service resiste. Plutot que de laisser l'extraction echouer sur
  // « DeleteFile a echoue ; code 5 », on force le processus, puis on met les
  // binaires de cote : un renommage reussit meme sur un fichier ouvert.
  Log('[PABB90] Service toujours actif apres 15 s : arret force de server.exe');
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM server.exe', '',
       SW_HIDE, ewWaitUntilTerminated, ExitCode);
  Sleep(2000);
  if not ServiceIsStopped(Sc) then
    Log('[PABB90] Service toujours pas arrete : on passe par le renommage');
  MoveBinariesAside(AppDir, StampNow());
end;

// Télécharge un MSI (vérif SHA256) dans le dossier temp et l'installe en
// silencieux. Renvoie True seulement si msiexec sort avec un code de succès
// (0 ou 3010 = succès + reboot requis). ExtraProps = propriétés MSI publiques
// (ex : "PASSWORD=xxx PORT=3306"). Toute exception réseau/hash est attrapée.
function DownloadAndRunMsi(const Url, FileName, Sha256, ExtraProps: String): Boolean;
var
  MsiPath: String;
  ExitCode: Integer;
begin
  Result := False;
  MsiPath := ExpandConstant('{tmp}\') + FileName;
  try
    SetProgress('Téléchargement de ' + FileName + ' (peut prendre 1-3 min)...');
    DownloadTemporaryFile(Url, FileName, Sha256, nil);
  except
    Log('[PABB90] Échec téléchargement ' + Url + ' : ' + GetExceptionMessage);
    Exit;
  end;

  SetProgress('Installation de ' + FileName + '...');
  if not ExecAndWait('msiexec.exe',
       '/i "' + MsiPath + '" /qn /norestart ' + ExtraProps, '', ExitCode) then
  begin
    Log('[PABB90] msiexec n''a pas pu démarrer pour ' + FileName);
    Exit;
  end;
  Log('[PABB90] msiexec ' + FileName + ' exit code = ' + IntToStr(ExitCode));
  // 0 = OK, 3010 = OK mais reboot requis (on ignore le reboot, services déjà up)
  Result := (ExitCode = 0) or (ExitCode = 3010);
end;

procedure WaitForServiceRunning(const Name: String; TimeoutSec: Integer);
var
  Elapsed, ExitCode: Integer;
begin
  Elapsed := 0;
  while Elapsed < TimeoutSec do
  begin
    if ExecAndWait('sc.exe', 'query "' + Name + '"', '', ExitCode) and (ExitCode = 0) then
    begin
      // Tenter un démarrage idempotent
      Exec('sc.exe', 'start "' + Name + '"', '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
      Sleep(2000);
      Exit;
    end;
    Sleep(2000);
    Elapsed := Elapsed + 2;
  end;
end;

{ ----- Étapes d'install ----- }

function InstallNodejs(): Boolean;
begin
  if FindNodeExe() <> '' then
  begin
    SetProgress('Node.js déjà présent');
    Result := True;
    Exit;
  end;
  if not DownloadAndRunMsi(NODE_MSI_URL, 'node.msi', NODE_MSI_SHA256, '') then
  begin
    Result := False;
    Exit;
  end;
  Result := FindNodeExe() <> '';
end;

function InstallMariaDB(): Boolean;
begin
  if FindMysqlExe() <> '' then
  begin
    SetProgress('MariaDB déjà présent');
    MariaWeInstalled := False;  { préexistant : on ne connaît pas son mot de passe root }
    Result := True;
    Exit;
  end;
  // Le MSI MariaDB installe le serveur comme service Windows et fixe le mot de
  // passe root qu'on lui passe (PASSWORD=...). On évite ainsi l'hypothèse
  // fragile "root accessible sans mot de passe" de l'ancienne version winget.
  if not DownloadAndRunMsi(MARIADB_MSI_URL, 'mariadb.msi', MARIADB_MSI_SHA256,
       'SERVICENAME=MariaDB PORT=3306 UTF8=1 PASSWORD="' + MariaRootPassword + '"') then
  begin
    Result := False;
    Exit;
  end;
  MariaWeInstalled := True;
  WaitForServiceRunning('MariaDB', 60);
  Result := FindMysqlExe() <> '';
end;

// Teste une connexion root (auth donnée) via 'SELECT 1'. Pas de redirection
// cmd ici : on appelle mariadb.exe directement, on ne veut que le code retour.
function ProbeRoot(const MysqlExe, Auth: String): Boolean;
var
  ExitCode: Integer;
begin
  Result := ExecAndWait(MysqlExe, Auth + ' --connect-timeout=3 -e "SELECT 1"', '', ExitCode)
            and (ExitCode = 0);
end;

// Attend que MariaDB accepte les connexions (mysqld met plusieurs secondes à
// démarrer après l'install du service) ET résout l'auth root qui marche :
// d'abord avec le mot de passe qu'on a fixé via le MSI, sinon en passwordless
// (install MariaDB préexistante). Renvoie '' si rien ne marche après ~60s.
function ResolveRootAuth(const MysqlExe: String): String;
var
  i: Integer;
  WithPw: String;
begin
  WithPw := '--user=root --password=' + MariaRootPassword;
  Result := '';
  for i := 1 to 30 do
  begin
    if (MariaRootPassword <> '') and ProbeRoot(MysqlExe, WithPw) then
    begin Result := WithPw; Exit; end;
    if ProbeRoot(MysqlExe, '--user=root') then
    begin Result := '--user=root'; Exit; end;
    Sleep(2000);
  end;
end;

// ---------------------------------------------------------------------------
// MIGRATIONS DE SCHÉMA
// ---------------------------------------------------------------------------
// Le schéma n'est plus appliqué "en bloc" : l'ancien db.sql commençait par
// 25 DROP TABLE, donc réinstaller ou mettre à jour par-dessus une base
// existante effaçait tout le club. On applique désormais, dans l'ordre, les
// fichiers {app}\migrations\NNN_*.sql absents de la table `schema_migrations`.
//
// Conséquences :
//   - base vierge      -> toutes les migrations sont jouées (= installation)
//   - base déjà à jour -> rien n'est fait
//   - base d'une version antérieure -> seules les migrations manquantes sont
//     jouées, les données déjà saisies sont conservées
//
// Une base PABB90 antérieure au système de migrations n'a pas de table
// `schema_migrations` : 001_baseline.sql lui sera appliqué, mais il est écrit
// en CREATE TABLE IF NOT EXISTS / INSERT IGNORE et ne touche donc à aucune
// de ses données.

// Exécute une requête sur la base fft et renvoie la 1re cellule du résultat.
// Renvoie '' si la requête échoue (table absente, connexion perdue...).
function SqlScalar(const MysqlExe, RootAuth, Query: String): String;
var
  OutFile: String;
  ExitCode: Integer;
  Lines: TArrayOfString;
begin
  Result := '';
  OutFile := ExpandConstant('{tmp}\fft-sql-out.txt');
  DeleteFile(OutFile);
  if not ExecCmdShell('"' + MysqlExe + '" ' + RootAuth +
       ' fft --batch --skip-column-names -e "' + Query + '" > "' + OutFile + '" 2>nul',
       '', ExitCode) then
    Exit;
  if ExitCode <> 0 then
    Exit;
  if LoadStringsFromFile(OutFile, Lines) and (GetArrayLength(Lines) > 0) then
    Result := Trim(Lines[0]);
end;

// Liste triée des migrations présentes dans {app}\migrations.
// FindFirst ne garantit aucun ordre : c'est le préfixe numérique du nom de
// fichier (001_, 002_...) qui fixe l'ordre d'application, d'où le Sort.
function ListMigrations(const MigDir: String): TStringList;
var
  FindRec: TFindRec;
begin
  Result := TStringList.Create;
  if FindFirst(MigDir + '\*.sql', FindRec) then
  begin
    try
      repeat
        if (FindRec.Attributes and FILE_ATTRIBUTE_DIRECTORY) = 0 then
          Result.Add(FindRec.Name);
      until not FindNext(FindRec);
    finally
      FindClose(FindRec);
    end;
  end;
  Result.Sort;
end;

// Applique les migrations en attente. False = une migration a échoué ; elle
// n'est alors PAS enregistrée dans schema_migrations, donc elle sera retentée
// à la prochaine installation plutôt que d'être silencieusement sautée.
function RunMigrations(const MysqlExe, RootAuth, DbLog: String): Boolean;
var
  Names: TStringList;
  i, ExitCode, Underscore: Integer;
  MigDir, MigFile, Version: String;
begin
  Result := False;
  MigDir := ExpandConstant('{app}\migrations');

  SetProgress('Préparation du suivi des migrations...');
  if not ExecCmdShell('"' + MysqlExe + '" ' + RootAuth + ' fft -e "' +
       'CREATE TABLE IF NOT EXISTS schema_migrations (' +
       'version VARCHAR(64) NOT NULL PRIMARY KEY, ' +
       'filename VARCHAR(255) NOT NULL, ' +
       'applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP' +
       ') ENGINE=InnoDB;" >> "' + DbLog + '" 2>&1', '', ExitCode) then
    Exit;
  if ExitCode <> 0 then
    Exit;

  Names := ListMigrations(MigDir);
  try
    if Names.Count = 0 then
    begin
      Log('[PABB90] Aucune migration trouvée dans ' + MigDir);
      Exit;
    end;

    for i := 0 to Names.Count - 1 do
    begin
      MigFile := Names[i];
      Underscore := Pos('_', MigFile);
      if Underscore < 2 then
        Continue;
      Version := Copy(MigFile, 1, Underscore - 1);

      if SqlScalar(MysqlExe, RootAuth,
           'SELECT COUNT(*) FROM schema_migrations WHERE version = ''' + Version + '''') = '1' then
      begin
        Log('[PABB90] Migration ' + MigFile + ' déjà appliquée');
        Continue;
      end;

      SetProgress('Application de la migration ' + MigFile + '...');
      if not ExecCmdShell('"' + MysqlExe + '" ' + RootAuth + ' fft < "' +
           MigDir + '\' + MigFile + '" >> "' + DbLog + '" 2>&1', '', ExitCode) then
        Exit;
      if ExitCode <> 0 then
      begin
        Log('[PABB90] Échec de la migration ' + MigFile + ' (code ' + IntToStr(ExitCode) + ')');
        Exit;
      end;

      if not ExecCmdShell('"' + MysqlExe + '" ' + RootAuth + ' fft -e "' +
           'INSERT INTO schema_migrations (version, filename) VALUES (' +
           '''' + Version + ''', ''' + MigFile + ''');" >> "' + DbLog + '" 2>&1',
           '', ExitCode) then
        Exit;
      if ExitCode <> 0 then
        Exit;

      Log('[PABB90] Migration ' + MigFile + ' appliquée');
    end;
  finally
    Names.Free;
  end;
  Result := True;
end;

function ConfigureDatabase(const MysqlExe: String): Boolean;
var
  ExitCode: Integer;
  SqlInit, EnvFile, EnvContent, RootAuth, DbLog: String;
begin
  SetProgress('Attente du démarrage de MariaDB...');

  // mysqld n'accepte pas les connexions immédiatement après l'install du
  // service : on attend activement et on récupère l'auth root opérante.
  RootAuth := ResolveRootAuth(MysqlExe);
  if RootAuth = '' then
  begin
    SuppressibleMsgBox('Impossible de se connecter à MariaDB en root après 60s.'#13#10 +
           'Le service MariaDB n''a peut-être pas démarré. Voir db-setup.log.',
           mbCriticalError, MB_OK, IDOK);
    Result := False;
    Exit;
  end;

  SetProgress('Configuration de la base de données...');
  DbLog := ExpandConstant('{app}\db-setup.log');  // dumpé par la CI en cas d'échec

  SqlInit := ExpandConstant('{tmp}\fft-init.sql');
  SaveStringToFile(SqlInit,
    'CREATE DATABASE IF NOT EXISTS `fft` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;' + #13#10 +
    'CREATE USER IF NOT EXISTS ''fft_user''@''localhost'' IDENTIFIED BY ''' + DbPassword + ''';' + #13#10 +
    'ALTER USER ''fft_user''@''localhost'' IDENTIFIED BY ''' + DbPassword + ''';' + #13#10 +
    'GRANT ALL PRIVILEGES ON `fft`.* TO ''fft_user''@''localhost'';' + #13#10 +
    'FLUSH PRIVILEGES;' + #13#10, False);

  if not ExecCmdShell('"' + MysqlExe + '" ' + RootAuth + ' < "' + SqlInit + '" >> "' + DbLog + '" 2>&1', '', ExitCode)
     or (ExitCode <> 0) then
  begin
    SuppressibleMsgBox('Échec de la création de la base de données (code ' + IntToStr(ExitCode) + ').'#13#10 +
           'Voir db-setup.log pour le détail de l''erreur MariaDB.',
           mbCriticalError, MB_OK, IDOK);
    Result := False;
    Exit;
  end;

  // Migrations : installe le schema sur une base vierge, n'applique que les
  // migrations manquantes sur une base existante. Plus aucun jeu de demo
  // n'est pose ici : une installation part sur une base propre.
  if not RunMigrations(MysqlExe, RootAuth, DbLog) then
  begin
    SuppressibleMsgBox('Echec de la migration du schema de la base.'#13#10 +
           'Voir db-setup.log pour le detail de l''erreur MariaDB.',
           mbCriticalError, MB_OK, IDOK);
    Result := False;
    Exit;
  end;

  EnvFile := ExpandConstant('{app}\.env');
  EnvContent :=
    'PORT=3000' + #13#10 + #13#10 +
    'DB_HOST=localhost' + #13#10 +
    'DB_USER=fft_user' + #13#10 +
    'DB_PASSWORD=' + DbPassword + #13#10 +
    'DB_NAME=fft' + #13#10 + #13#10 +
    'JWT_SECRET=' + JwtSecret + #13#10 +
    'JWT_EXPIRES_IN=12h' + #13#10 + #13#10 +
    '# Sauvegarde / restauration depuis Administration > Parametres' + #13#10 +
    'MYSQLDUMP=' + FindMysqlDumpExe() + #13#10 +
    'MYSQLCLIENT=' + MysqlExe + #13#10 +
    'BACKUP_TMP=' + ExpandConstant('{app}') + #13#10;
  SaveStringToFile(EnvFile, EnvContent, False);

  Result := True;
end;

function InstallNpmDeps(const NodeExe: String): Boolean;
var
  ExitCode: Integer;
  NpmCmd, AppDir: String;
begin
  SetProgress('Installation des dépendances Node (npm install)...');
  AppDir := ExpandConstant('{app}');
  NpmCmd := ExtractFilePath(NodeExe) + 'npm.cmd';
  if not FileExists(NpmCmd) then
  begin
    SuppressibleMsgBox('npm.cmd introuvable à côté de node.exe : ' + NpmCmd,
           mbCriticalError, MB_OK, IDOK);
    Result := False;
    Exit;
  end;
  ExecAndWait(NpmCmd, 'install --omit=dev --no-fund --no-audit', AppDir, ExitCode);

  if not FileExists(ExpandConstant('{app}\frontend\dist\frontend\browser\index.html')) then
  begin
    SetProgress('Installation et build du front Angular (peut prendre 2-3 min)...');
    ExecAndWait(NpmCmd, 'install --no-fund --no-audit',
                ExpandConstant('{app}\frontend'), ExitCode);
    ExecAndWait(NpmCmd, 'run build', ExpandConstant('{app}\frontend'), ExitCode);
  end;
  Result := True;
end;

// Service Windows NATIF (plus de NSSM) : server.exe embarque le dispatcher
// SCM via amalgame-service, donc sc.exe suffit. La config passe par la clé
// registre Environment du service (un service tourne avec CWD=system32, pas
// {app}) — le binaire la lit via Config.Get qui priorise l'env process.
function InstallService(): Boolean;
var
  ExitCode: Integer;
  AppDir, ExePath, Sc: String;
  EnvData: String;
begin
  SetProgress('Installation du service Windows natif PABB90 (auto-start)...');
  AppDir  := ExpandConstant('{app}');
  ExePath := ExpandConstant('{app}\server.exe');
  Sc      := ExpandConstant('{sys}\sc.exe');

  Exec(Sc, 'stop PABB90',   '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
  Exec(Sc, 'delete PABB90', '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
  Sleep(1000);

  Exec(Sc, 'create PABB90 binPath= "' + ExePath + '" start= auto DisplayName= "PABB90"',
       '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
  // Au boot, le SCM doit démarrer MariaDB AVANT PABB90 : sinon le back
  // démarre sur une base injoignable. Il se reconnecte désormais tout seul
  // (lib/db.am), mais autant ne pas partir en erreur. La dépendance n'est
  // posée que si un service nommé MariaDB existe (celui que notre MSI
  // installe, SERVICENAME=MariaDB) : une dépendance vers un service absent
  // empêcherait PABB90 de démarrer du tout (erreur 1075).
  if Exec(Sc, 'query MariaDB', '', SW_HIDE, ewWaitUntilTerminated, ExitCode)
     and (ExitCode = 0) then
  begin
    Exec(Sc, 'config PABB90 depend= MariaDB', '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
    Log('[PABB90] Service PABB90 dépendant de MariaDB');
  end
  else
    Log('[PABB90] Pas de service "MariaDB" : dépendance de service non posée');
  Exec(Sc, 'description PABB90 "PABB90 - Gestion de tournois de tarot"',
       '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
  // Restart automatique en cas de crash (3 essais : 5s, 5s, 15s)
  Exec(Sc, 'failure PABB90 reset= 60 actions= restart/5000/restart/5000/restart/15000',
       '', SW_HIDE, ewWaitUntilTerminated, ExitCode);

  // Environnement du service (REG_MULTI_SZ). RegWriteMultiStringValue attend
  // une String unique dont les entrées sont séparées par #0 (Inno ajoute le
  // double-NUL terminal). FRONT_DIR en absolu pour servir le bundle Angular
  // malgré le CWD=system32.
  EnvData :=
    'PORT=3000'        + #0 +
    'SOCKET_PORT=3001' + #0 +
    'DB_HOST=localhost' + #0 +
    'DB_USER=fft_user' + #0 +
    'DB_PASSWORD=' + DbPassword + #0 +
    'DB_NAME=fft'      + #0 +
    'JWT_SECRET=' + JwtSecret + #0 +
    'MYSQLDUMP=' + FindMysqlDumpExe() + #0 +
    'MYSQLCLIENT=' + FindMysqlExe() + #0 +
    'BACKUP_TMP=' + AppDir + #0 +
    'FRONT_DIR=' + AppDir + '\frontend\dist\frontend\browser';
  RegWriteMultiStringValue(HKLM, 'SYSTEM\CurrentControlSet\Services\PABB90', 'Environment', EnvData);
  // Le service tourne en LocalSystem : son PATH ne contient pas le bin\ de
  // MariaDB, donc un nom nu ne se resout pas. Si on n'a pas su localiser
  // mysqldump, les boutons Sauvegarder/Restaurer echoueront -- on le trace.
  if FindMysqlDumpExe() = '' then
    Log('[PABB90] mysqldump introuvable : sauvegarde depuis l''application indisponible')
  else
    Log('[PABB90] mysqldump : ' + FindMysqlDumpExe());

  Exec(Sc, 'start PABB90', '', SW_HIDE, ewWaitUntilTerminated, ExitCode);
  Sleep(2000);

  // Le nouveau service tourne : les binaires de l'ancienne version ne sont
  // plus tenus par personne, on peut les effacer.
  PurgeOldBinaries(AppDir);
  Result := True;
end;

{ ----- Hook principal ----- }

procedure InitializeWizard;
begin
  // NB : pas de Randomize() en Inno Pascal Script (la fonction n'existe
  // pas, le générateur Random() est auto-seedé au démarrage du script).
  DbPassword := GenerateRandomPassword(24);
  JwtSecret  := GenerateRandomPassword(48);
  MariaRootPassword := GenerateRandomPassword(24);
  MariaWeInstalled := False;
  ProgressPage := CreateOutputProgressPage(
    'Configuration runtime',
    'Installation et démarrage de PABB90 en cours.');
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  MysqlExe: String;
begin
  if CurStep <> ssPostInstall then Exit;

  ProgressPage.SetText('Préparation...', '');
  ProgressPage.Show;
  try
    // Plus de Node : le back est un binaire AM (server.exe) et le front est
    // pré-buildé/bundlé. On installe juste MariaDB + le service natif.
    if not InstallMariaDB() then
    begin
      SuppressibleMsgBox('Impossible d''installer MariaDB (téléchargement ou MSI en échec). Annulation.'#13#10 +
             'Voir le log d''installation pour le détail.', mbCriticalError, MB_OK, IDOK);
      Abort;
    end;

    MysqlExe := FindMysqlExe();
    if MysqlExe = '' then
    begin
      SuppressibleMsgBox('MariaDB introuvable après install. Redémarrer la machine et relancer.',
             mbCriticalError, MB_OK, IDOK);
      Abort;
    end;

    if not ConfigureDatabase(MysqlExe) then Abort;
    if not InstallService() then Abort;

    SetProgress('Installation terminée avec succès !');
    Sleep(1500);
  finally
    ProgressPage.Hide;
  end;
end;
