// Outils de fichiers côté navigateur.

/** Lit un fichier en data URL (photo, CV) pour l'envoyer à l'API. */
export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Ouvre un fichier téléchargé (Blob) dans un nouvel onglet. */
export function openBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const tab = window.open(url, '_blank', 'noopener');
  if (!tab) {
    // Fenêtre bloquée : téléchargement direct.
    const link = document.createElement('a');
    link.href = url;
    link.download = 'document.pdf';
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Jours restants avant une date 'AAAA-MM-JJ' (négatif si dépassée). */
export function daysUntil(isoDate: string): number {
  const target = new Date(`${isoDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}
