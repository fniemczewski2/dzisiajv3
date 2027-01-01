// types/pdfmake.d.ts

declare module "pdfmake/build/pdfmake";
declare module "pdfmake/build/vfs_fonts";

// Serwerowe API – tylko to, czego używa lib/server/mailPdf.ts.
declare module "pdfmake" {
  const pdfMake: {
    virtualfs: { writeFileSync(name: string, data: string, encoding: "base64"): void };
    setFonts(fonts: Record<string, Record<string, string>>): void;
    setUrlAccessPolicy(policy: (url: string) => boolean): void;
    setLocalAccessPolicy(policy: (path: string) => boolean): void;
    createPdf(document: unknown): { getBuffer(): Promise<Uint8Array> };
  };
  export default pdfMake;
}
