FROM nginx:alpine

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy static website files
COPY ../index.html /usr/share/nginx/html/
COPY ../styles.css /usr/share/nginx/html/
COPY ../script.js /usr/share/nginx/html/
COPY ../image /usr/share/nginx/html/image/

EXPOSE 80
