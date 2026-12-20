const copy = document.querySelector('[data-copy]');
copy?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copy.dataset.copy);
    copy.textContent = 'Copied';
    setTimeout(() => { copy.textContent = 'Copy link'; }, 1800);
  } catch {
    window.prompt('Copy this link', copy.dataset.copy);
  }
});
