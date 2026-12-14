/// <reference types="vite/client" />

declare module 'utif2' {
  export interface UtifIfd {
    width: number;
    height: number;
    t256?: number[];
    t257?: number[];
    t258?: number[];
    data?: Uint8Array;
    [key: string]: unknown;
  }
  const UTIF: {
    decode(buffer: ArrayBuffer): UtifIfd[];
    decodeImage(buffer: ArrayBuffer, ifd: UtifIfd): void;
    toRGBA8(ifd: UtifIfd): Uint8Array;
  };
  export default UTIF;
}
