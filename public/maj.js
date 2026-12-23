// Recharge l'appli sur la version en ligne.
// Netlify sert ce fichier à la place d'un /assets/ disparu (voir netlify.toml) : une appli restée
// ouverte pendant une mise en ligne demande encore les anciens fichiers, ce qui donnait un écran blanc.
if (Date.now() - Number(sessionStorage.getItem('maj') || 0) > 10000) { // jamais deux fois de suite
  sessionStorage.setItem('maj', String(Date.now()));
  if ('caches' in window) await Promise.all((await caches.keys()).map(nom => caches.delete(nom)));
  location.reload();
  await new Promise(() => {}); // garde l'écran de chargement jusqu'au rechargement
}
