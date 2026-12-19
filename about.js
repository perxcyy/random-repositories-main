const aboutDialog = document.getElementById('aboutDialog');
const aboutText = document.getElementById('aboutText');
const aboutNote = aboutText.closest('.about-note');
const openAbout = document.getElementById('openAbout');
const aboutMessage = `About unsent;

Some words are too difficult to say out loud. Some feelings are too complicated to explain. And some messages are never meant to be sent to the people they're written for.

unsent. is a little corner of the internet where you can let those words go.

Whether it's a confession you've been keeping to yourself, an apology you never got to make, a message to someone you miss, a thought you've been carrying, or simply something you wish someone could hear — this is a place for all of it.

Write anonymously. Leave your words behind. Let someone, somewhere, find them.

No names. No expectations. No need to explain yourself.

Because sometimes, getting the words out is enough.

Some things are better left unsent, but never left unspoken.

— with love, perxcy.

I will improve this site some other time:>` ;
let typingTimer;

function showLatestText() {
  aboutNote.scrollTop = aboutNote.scrollHeight;
}

function openAboutDialog() {
  if (!aboutDialog.open) aboutDialog.showModal();

  window.clearInterval(typingTimer);
  const fullText = aboutMessage;
  aboutText.textContent = '';

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    aboutText.textContent = fullText;
    showLatestText();
    return;
  }

  let characterIndex = 0;
  typingTimer = window.setInterval(() => {
    aboutText.textContent += fullText.charAt(characterIndex);
    characterIndex += 1;
    showLatestText();

    if (characterIndex >= fullText.length) {
      window.clearInterval(typingTimer);
    }
  }, 32);
}

openAbout.addEventListener('click', openAboutDialog);

document.getElementById('closeAbout').addEventListener('click', () => {
  aboutDialog.close();
});

aboutDialog.addEventListener('close', () => {
  window.clearInterval(typingTimer);
});

aboutDialog.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    aboutDialog.close();
  }
});

aboutDialog.addEventListener('click', event => {
  if (event.target === aboutDialog) aboutDialog.close();
});

if (window.location.hash === '#about') openAboutDialog();