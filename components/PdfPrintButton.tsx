"use client";

import { IconDownload } from "@/components/icons";

export function PdfPrintButton({
  filename,
  disabled = false,
}: {
  filename: string;
  disabled?: boolean;
}) {
  function openPrintDialog() {
    const oldTitle = document.title;
    document.title = filename;
    window.print();
    document.title = oldTitle;
  }

  return (
    <button
      type="button"
      onClick={openPrintDialog}
      disabled={disabled}
      className="btn-secondary no-print"
      title="Na janela de impressão, escolha Salvar como PDF"
    >
      <IconDownload className="h-4 w-4" />
      Baixar PDF
    </button>
  );
}
