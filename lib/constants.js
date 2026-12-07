// Directory containing crontab files on this system. This will not
// work if you use a user-based cron directory such as /var/spool/cron
// as the crontab format we expect requires the username in the entry.
export const CRONTAB_DIR = process.env.MU_CRONTAB_DIR ?? '/etc/cron.d';

// Directory in which this cron service looks for its config.json file.
export const CONFIG_DIR = process.env.MU_CRON_CONFIG_DIR ?? '/config';

// The base directory where scripts reside. This is usually set to the following in the
// application's Docker Compose file:
// volumes:
//   - ./config/cron:/config
export const SCRIPT_DIR = process.env.MU_CRON_SCRIPT_DIR ?? '/config/scripts';

export const CRONTAB_VARIABLES = {
  // The shell binary used by cron, defaults to /bin/sh.
  SHELL: '/bin/sh',
  // Ommissions:
  // - Left out CRON_TZ in favor of relying on the system's timezone settings. The cron daemon
  //   automatically handles summer time in the following way:
  //   - If time was adjusted forward  by one hour (i.e., summer time/daylight savings time)
  //     then the jobs that would have normally run in the skipped interval are run
  //     immediately after the time skip.
  //   - If the time was adjusted backwards by one hour (i.e., winter time) then cron ensures
  //     jobs that have already executed do not run twice.
  // - Left out HOME in favor of 'SCRIPT_DIR' which gets put into the crontab entry directly.
  // - Left out LOGNAME and USER, which default to the the current user as read from
  //   /etc/passwd, and can not be changed from within a crontab.
  // - Left out MAILTO, MAILFROM, CONTENT_TYPE and CONTENT_TRANSFER_ENCODING as this service will
  //   not be sending mails.
  // - Left out MLS_LEVEL as it defaults to the SELinux security context of the user that created
  //   the crontab (i.e., this server's process); seems more sane to configure at a system level.
};

export default {
  CRONTAB_DIR,
  CONFIG_DIR,
  SCRIPT_DIR,
  CRONTAB_VARIABLES
}
