# backend/Dockerfile (przykład)
FROM php:8.3-fpm

# systemowe zależności (opcjonalnie)
RUN apt-get update && apt-get install -y \
    libicu-dev libzip-dev unzip git \
 && docker-php-ext-install intl zip

# TU JEST KLUCZ: PDO + MySQL
RUN docker-php-ext-install pdo pdo_mysql

# (opcjonalnie) composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
