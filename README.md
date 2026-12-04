# CyberDog Games 🐾

A WhatsApp game bot: a text RPG with coins, lives, ranks, missions, PvP and team raids, plus classic chat mini games. Menu pictures and tap buttons are kept from the original bot.

## Start
- `.play` – game hub with picture and buttons
- `.howto` – full instructions
- `.menu` – all commands

## RPG
`.start .profile .lb .daily .rank` • `.gamble 100 .fish .beg .work` • `.hunt .mine .bag .sell meat` • `.craft torch|rope|sword|shield|boat|golden sword|potion|armor` • `.use potion` • `.mission list|cave|forest|river|dungeon` • `.attack @user .duel @user .heal .revive` • `.raid .joinraid .raidstart .raidstatus .hit` • `.shop .buy potion|shield|life`

## Mini games
Trivia (`.trivia` → `.ans A`), Quick Math, Word Scramble, Riddles, Emoji Movie Quiz (`.ans <answer>`), Hangman (`.guess e`), Guess the Number (`.num 50`), Tic-Tac-Toe vs bot or friend (`.ttt`, `.ttt @friend`, `.ttt 5`), Rock Paper Scissors, Slots, Coin Flip, Dice, Truth or Dare, Would You Rather, 8-Ball. `.giveup` ends a game. Wins pay coins and points.

## Owner
`.setprefix` `.setmenuimage` `.autostatus on|off` `.autolikestatus on|off` (both start on unless switched off) `.statusemoji 🔥 💯` `.allowedstatusemoji` (list usable reaction emoji) `.menustyle` (1 Buttons, 2 List, 3 Number) `.vv` (reply to a view-once) `.antiviewonce on|off` `.autotype on|off` `.autorecord on|off` `.mode public|private` `.setbotname` `.setbio` `.setpp` / `.delpp` (reply to a picture) `.setbotprofile` `.settings`

Deploy exactly as before (`npm install`, then `npm start`; same Railway/Render/Docker files). Player data is saved in `cyberdog_games.json` in the data folder.

## Stays online by itself
You should not have to deploy again after a restart or a crash:
- **Reconnects forever** — WhatsApp drops are retried with a growing wait (3s up to 1 minute) until the bot is back.
- **Watchdog** — offline for 3 minutes opens a fresh connection; 15 minutes restarts the bot with the login kept.
- **Keeper pings itself** every 4 minutes, so a host that sleeps an idle service (Render's free plan) wakes it up again.
- **Memory guard** — when memory runs low the bot saves the login and restarts itself clean, instead of quietly wedging.
- **Fatal-error recovery** — an unexpected crash saves the login and exits cleanly so the manager or host starts a fresh process.
- **Reliable status automation** — views and reactions run independently with a 12-second timeout; failures appear as warnings instead of disappearing into debug logs.
- **Sessions come back** — with `DATABASE_URL` (or a mounted disk) every linked number is restored on the next start, so no re-pairing.
