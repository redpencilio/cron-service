# Cron Service

[![status-badge](https://build.redpencil.io/api/badges/2789/status.svg?events=push%2Crelease)](https://build.redpencil.io/repos/2789)

This service allows you to specify code that has to be run at a scheduled time interval.

**WARNING: EXPERIMENTAL**. This service is currently under development and the API may
significantly change in the next update(s). We are currently experimenting with a new API for
this service that matches more closely with the way "cron"-like behavior is implemented in
other Redpencil services.

## How does this currently work?

The service expects user scripts in the `config/cron/scripts/` directory and an entry in the
configuration file `config/cron/config.json` for that script, together with the cadence at which it
fires. When the service boots, it will read the configuration and generate a new crontab for
the `crond` service. The service supports the HTTP calls `GET /status` to read the current entries
in the crontab, and a `POST /reset` call which regenerates the crontab from the configuration.

### Important Considerations

- This service follows the timezone settings of the Docker image (which defaults to
  `Europe/Brussels`, change this in the `Dockerfile`). Summer time is automatically handled
  by `crond` in the following manner:
  - If time was adjusted forward  by one hour (i.e., summer time/daylight savings time)
    then the jobs that would have normally run in the skipped interval are run
    immediately after the time skip.
  - If the time was adjusted backwards by one hour (i.e., winter time) then cron ensures
    jobs that have already executed do not run twice.

- Any changes to script files are immediately picked up by `crond`, changes to the configuration
require a service restart or a `POST /reset` call.

## Getting Started

### Adding this Service to Your Stack

Create the directories `cron/` and `cron/scripts/` in your application's `config/` directory by
executing the following command:
```sh
mkdir -p config/cron/scripts
```
Then, add the following YAML snippet to your application's `docker-compose.yml`:
```yaml
services:
  cron:
    image: redpencil/cron:0.1.0
    volumes:
      - ./config/cron/:/config
```

### Adding a New Crontab Entry

Add the script you want to run to the `cron/scripts/` directory and make sure it is executable by
running the following command:
```sh
chmod +x config/cron/scripts/<your-script-file>
```
If your script is not in the right location, or not marked as executable, the service will throw an
error you can expect with `docker compose logs -ft cron`.

Then, create (or modify) the service's configuration file located at `config/cron/config.json`, it
consists of a `"version"` key which should be set to `"0.1.0"`, and a `"scripts"` key associated to a
list of objects of the form `{ "script": "...", "cadence": { ... } }`. Each entry in this array
specifies a _script_ and a _cadence_ at which to execute. The script path is relative to the
`config/cron/scripts/` directory (_e.g._, a script `config/cron/scripts/hello.sh` is written
as `"hello.sh"` in the config file). The cadence determines at which interval the script is executed,
its format is documented in more detail below. Here is an example of the `config/cron/config.json` file:
```json
{
  "version": "0.1.0",
  "scripts": [
    {
      "script": "<your-script-file-in-the-scripts-directory>",
      "cadence": {
        "minute": "*/10",
        "hour": "*",
        "day": "*",
        "month": "*",
        "weekday": "*"
      }
    }
  ]
}
```

There is a sample configuration present in the `examples/` directory of this repository.

## Development

### Running Tests

There is a suite of tests available that you can run with the following shell command:
```
node --test tests/
```

### Smoke Testing the Underlying `crond` Implementation
This service relies on the operating system's `crond` implementation which can vary on a
distribution by distribution basis. Depending on changes made to upstream by the distribution
maintainers, you may want to do the following procedure if you change the Linux distribution of the
Docker image.

A simple way to test if the underlying `crond` works is to add a script file
(such as `config/cron/scripts/test.sh`) that writes the current time to `/tmp/<some-file-name>`, _e.g._,
```bash
#!/bin/bash
echo "It is $(date +%H:%M), time for coffee." >> /tmp/test-cron-log"
```
Then, mark it as executable with `chmod +x test.sh` and add this lin e to the `"scripts"` key in the
configuration file:
```json
{ "scripts": "test.sh", "cadence": { "minute": "*/1", "hour": "*" } }
```
You can then tail the file in the container from your host with the following command:
```bash
docker compose exec cron tail -f /tmp/test-cron-log
```
It should print the current time in that file every minute.

## Reference

### Environment Variables

- `MU_CRONTAB_DIR` (default: `/etc/cron.d/`): directory that contains the crontab files on this
  system's `crond` implementation. Do not use `/var/spool/crontab` for this as the crontab format we
  assume includes the username of the user executing the script. This exists for distributions that
  change their default `/etc/cron.d` location from something other than what upstream `crond` picks.

- `MU_CRON_CONFIG_DIR` (default: `/config`): directory that contains the `config.json` that this
  service uses to configure the crontab.

- `MU_CRON_SCRIPT_DIR` (default: `/config/scripts`): directory that contains the script files that
  `crond` will execute.

### Config Format (`v0.1.0`)

The config format assumes a top-level `"version"` key set to a value of `"0.1.0"`, and a top-level
`"scripts"` key associated to an array of objects. This object array takes a `"script"` and
`"cadence"` key. The script path is relative to the
`config/cron/scripts/` directory (_e.g._, a script `config/cron/scripts/hello.sh` is written
as `"hello.sh"` in the config file). The cadence determines at which interval the script is
executed.

#### Cadence Format

The value associated to `"cadence"` is an object where all values follow the format that `crond`
uses for specifying time entries (*cf.,* `man 5 crontab`, with the exception of named months and
days, `~`, and `@` syntax which is not supported by the parser in `cron-service` as this can vary
between `crond` implementations). In brief, the grammar allows you to write the following:
- A number between a certain lower and upper bound (*e.g.*: `0` or `34` or `15`).
- A list of numbers (*e.g.*: `0,1,4,5`).
- A number range (*e.g.*: `0-5`, which is short for `0,1,2,3,4,5`).
- A number or range with a step size (*e.g.*: `1/5` which is short for `1,5,10,15,...` or `0-10/2`
which is short for `0,2,4,6,8,10`).
- A mix of the above (*e.g.*: `0-5/2,10,12,15-20,30/5`).
- A wildcard (*e.g.*: `*` which is short for `0,1,2,3,4,5,6,...`).
- A stepped wildcard (*e.g.*: `*/2` which is short for `0,2,4,6,8,...`).
There is an LL(1) parser for this format in the codebase that warns you when you make a mistake
against this. The supported keys are the following:
- `"minute"`: determines at which minutes to execute, takes on values between `0` and `59`.
- `"hour"`: determines at which hours to execute, takes on values between `0` and `23`
- `"day"`: determines at which days of the month to execute, takes on values between `1` and `31`.
- `"month"`: determines in which months to execute, takes on values between `1` and `12`.
- `"weekday"`: determines on which weekdays to execute, takes on values between `0` and `7`. Sunday
is both `0` and `7`; the other days start from `1=Monday`, `2=Tuesday`, ...

##### Default Cadence

If you leave the cadence to be an empty object (`{}`), then the default settings are the following:
- `"minute"`: `'0'`
- `"hour"`: `'0'`
- `"day"`: `'*'`
- `"month"`: `'*'`
- `"weekday"`: `'*'`
This reads as: "execute every day at midnight (00:00)".

It is possible to only overwrite the keys you care about, the others will take on the default value
given here. Hence, the format `{ "minute": "*/1", "hour": "*" }` will execute the script every minute.

##### Example Cadence Specifications

- Execute every Saturday at midnight: `{ "weekday": "6" }`.
- Execute on Monday, Wednesday and Friday: `{ "weekday": "1-6/2" }`.
- Execute at midnight, every first day of the month: `{ "day": "1" }`.
- Execute every hour at the hour: `{ "hour": "*" }`.
- Execute 15 minutes past every hour: `{ "minute": "15", "hour": "*" }`.

#### Example Format
```json
{
  "version": "0.1.0",
  "scripts": [
    {
      "script": "<your-script-file-in-the-scripts-directory>",
      "cadence": {
        "minute": "*/10",
        "hour": "*",
        "day": "*",
        "month": "*",
        "weekday": "*"
      }
    }
  ]
}
```

### HTTP API

#### `GET /status`

Responds with `200 OK` and a JSON object representing the currently loaded crontab configuration.

#### `POST /reset`

Takes an empty request body, replaces the current crontab configuration with the configuration
settings present it `$MU_CRON_CONFIG_DIR/config.json`, and returns `200 OK`.
