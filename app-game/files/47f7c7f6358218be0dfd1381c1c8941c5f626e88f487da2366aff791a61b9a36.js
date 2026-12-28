// Where Daily Race scores and Daily Challenge wins are kept.
//   url: the address of the "daily-race" function on Supabase, e.g. https://abcdefgh.supabase.co/functions/v1/daily-race
// While url is empty both still work and keep your own best, and the leaderboards say they aren't switched on yet.
window.FROG_SCORES = { url: 'https://lsceiweuqgdfecvenpil.supabase.co/functions/v1/daily-race' };
// Where the anonymous play notes go (log.js), a function of its own on the same Supabase project. While url is empty nothing is asked, kept or sent.
window.FROG_LOG = { url: 'https://lsceiweuqgdfecvenpil.supabase.co/functions/v1/play-log' };
