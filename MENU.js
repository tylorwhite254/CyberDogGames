// CyberDog Games menu customization file.
// Edit this file to change the menu heading, intro text, categories, or listed commands.
// Commands are displayed with the current prefix automatically.
// Restarting the bot is not required; the file is reloaded when .menu is used.

module.exports = {
  heading: 'CyberDog Games',
  intro: 'Text RPG + mini games. Type .play to begin, .howto for instructions.',
  menuMedia: [
    'https://files.catbox.moe/d9u6ul.mp4',
    'https://files.catbox.moe/gos8df.mp4',
    'https://files.catbox.moe/gtb785.mp4',
    'https://files.catbox.moe/ep9vkw.jpeg',
    'https://files.catbox.moe/97vc9w.mp4'
  ],
  // Link opened by the Channel button on the menu.
  channelUrl: 'https://whatsapp.com/channel/0029VbAvp6OCXC3LkXKNmM3X',
  ownerName: '+263 71 715 3261',
  library: '@whiskeysockets/baileys',
  metadataLabels: {
    uptime: 'Uptime',
    owner: 'Owner',
    library: 'Library',
    user: 'User',
    plugins: 'Plugins'
  },
  categories: {
    basic: ['play', 'howto', 'start', 'profile', 'lb', 'daily', 'rank', 'menu', 'ping', 'alive'],
    earn: ['gamble', 'fish', 'beg', 'work'],
    gather: ['hunt', 'mine', 'bag', 'sell'],
    craft: ['craft', 'use'],
    missions: ['mission'],
    pvp: ['attack', 'duel', 'heal', 'revive'],
    raid: ['raid', 'joinraid', 'raidstart', 'raidstatus', 'hit'],
    shop: ['shop', 'buy'],
    minigames: ['trivia', 'math', 'scramble', 'riddle', 'emoji', 'ans', 'hangman', 'guess', 'guessnum', 'num', 'ttt', 'giveup'],
    luck: ['slots', 'flip', 'dice', 'rps'],
    party: ['truth', 'dare', 'wyr', '8ball'],
    owner: ['setprefix', 'setmenuimage', 'autostatus', 'autolikestatus', 'statusemoji', 'allowedstatusemoji', 'menustyle', 'vv', 'antiviewonce', 'autotype', 'autorecord', 'mode', 'setbotname', 'setbio', 'setpp', 'delpp', 'setbotprofile', 'settings']
  }
}
