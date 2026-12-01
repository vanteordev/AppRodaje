/**
 * Genera el PDF del historial y abre el menú Compartir (WhatsApp, correo, Archivos…). Todo en el móvil.
 * También comparte el CSV de movimientos.
 */
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { historyHtml, type HistoryPdfInput } from './html';

export async function shareHistoryPdf(input: HistoryPdfInput) {
  const { uri } = await Print.printToFileAsync({ html: historyHtml(input), width: 595, height: 842 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Historial de ${input.vehicle.name}` });
}

export async function shareCsv(name: string, csv: string) {
  const file = new File(Paths.cache, `${name.replace(/[^\w-]+/g, '_')}.csv`);
  if (file.exists) file.delete();
  file.create();
  // BOM para que Excel reconozca los acentos
  await file.write(`﻿${csv}`);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: name });
}
