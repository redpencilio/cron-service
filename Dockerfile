FROM semtech/mu-javascript-template:1.9.1

# Install the cron daemon.
RUN apt-get update                       \
    && apt-get install --yes cron tzdata \
    && rm -rf /var/lib/apt/lists/*

# Set the timezone to Europe/Brussels
ENV TZ=Europe/Brussels
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime \
    && echo $TZ > /etc/timezone \
    && dpkg-reconfigure -f noninteractive tzdata

# we don't use this directory, but it silences a log error.
RUN mkdir app/config

# Run the cron daemon next to the mu service.
CMD ["bash", "-c", "cron -f & exec bash /usr/src/app/boot.sh"]