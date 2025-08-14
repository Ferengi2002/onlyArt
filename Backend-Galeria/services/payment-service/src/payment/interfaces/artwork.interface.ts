export interface ArtworkResponse {
  id: string;
  title: string;
  price: number | string; // Puede venir como string desde la DB
  isForSale: boolean;
  status: string;
  authorReference: string;
}

export interface ValidatedArtwork {
  id: string;
  title: string;
  price: number; // Siempre number después de validación
  isForSale: boolean;
  status: string;
  authorReference: string;
}