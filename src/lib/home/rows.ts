/** Typen der Linkliste mit Bildbühne (`RowList.astro`) und ihrer Aufrufer. */

export interface RowImage {
  src: string;
  width: number;
  height: number;
}

export interface Row {
  href: string;
  title: string;
  text: string;
  /** Benannter Bildplatz (z. B. bei den Themen); landet als `data-slot` im Markup. */
  slot?: string;
  image?: RowImage;
}
