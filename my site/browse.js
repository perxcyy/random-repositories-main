const browseThemeToggle = document.getElementById('themeToggle');
const browseSearch = document.getElementById('browseSearch');
const allMessages = document.getElementById('allMessages');

if (localStorage.getItem('theme') === 'dark') {
  document.body.classList.add('dark');
  browseThemeToggle.textContent = '☀';
} else {
  browseThemeToggle.textContent = '☾';
}

browseThemeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  browseThemeToggle.textContent = isDark ? '☀' : '☾';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

function formatMessageDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

try {
  const submittedMessages = JSON.parse(localStorage.getItem('unsentMessages') || '[]');
  if (Array.isArray(submittedMessages)) {
    submittedMessages.forEach(entry => {
      if (typeof entry.text !== 'string' || !entry.text.trim()) return;

      const note = document.createElement('article');
      const content = document.createElement('div');
      const message = document.createElement('p');

      note.className = 'note';
      note.tabIndex = 0;
      note.setAttribute('role', 'button');
      note.setAttribute('aria-haspopup', 'dialog');
      note.dataset.previewUrl = typeof entry.previewUrl === 'string' ? entry.previewUrl : '';
      message.className = 'message';
      message.textContent = entry.text;
      content.append(message);
      note.append(content);

      if (typeof entry.song === 'string' && entry.song.trim()) {
        const song = document.createElement('div');
        song.className = 'song';
        song.textContent = entry.song;
        note.append(song);
      }

      if (typeof entry.signoff === 'string' && entry.signoff.trim()) {
        const signoff = document.createElement('div');
        signoff.className = 'sign-off';
        signoff.textContent = entry.signoff;
        note.append(signoff);
      }

      const formattedDate = formatMessageDate(entry.createdAt);
      if (formattedDate) {
        const timestamp = document.createElement('time');
        timestamp.className = 'note-time';
        timestamp.dateTime = entry.createdAt;
        timestamp.textContent = formattedDate;
        note.append(timestamp);
      }

      allMessages.prepend(note);
    });
  }
} catch {
  // Ignore malformed local demo data and keep the sample wall available.
}

browseSearch.addEventListener('input', event => {
  const query = event.target.value.toLowerCase().trim();
  allMessages.querySelectorAll('.note').forEach(note => {
    note.hidden = !note.textContent.toLowerCase().includes(query);
  });
});