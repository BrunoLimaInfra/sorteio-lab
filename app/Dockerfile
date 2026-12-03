# Receita para montar a "caixinha" (imagem) do site.

# Parte de uma imagem pronta com Node.js 22
FROM node:22-alpine

# Pasta de trabalho dentro do container
WORKDIR /app

# Instala as bibliotecas (express e pg)
COPY package.json ./
RUN npm install --omit=dev

# Copia o codigo do site
COPY . .

# Roda com um usuario sem privilegios de administrador (seguranca)
USER node

EXPOSE 3000
CMD ["node", "server.js"]
