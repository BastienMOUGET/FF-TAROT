import { Component, computed, input } from '@angular/core';
import qrcode from 'qrcode-generator';

// QR code d'une adresse (saisie d'une table sur téléphone), dessiné dans le
// navigateur : aucune image ni service extérieur. L'image (GIF) est nette à
// l'impression grâce au rendu « pixelated ».
@Component({
  selector: 'app-qr-code',
  template: `<img [src]="dataUrl()" [style.width.px]="size()" [style.height.px]="size()" [alt]="'QR code : ' + value()" />`,
  styles: `img { display: block; image-rendering: pixelated; }`,
})
export class QrCode {
  value = input.required<string>();
  size = input(96);

  dataUrl = computed(() => {
    const qr = qrcode(0, 'M');
    qr.addData(this.value());
    qr.make();
    return qr.createDataURL(4, 2);
  });
}
