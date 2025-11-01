# streaming
npm install 

create a cert directory 
go inside the cert directory and then run 
# Generate a private key
openssl genrsa -out key.pem 2048

# Generate a self-signed certificate (valid for 365 days)
openssl req -new -x509 -key key.pem -out cert.pem -days 365


# then 
node server.js
