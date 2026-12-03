# sorteio-lab

Sistema de sorteio - laboratório AWS.

Site público onde a pessoa escolhe um produto de informática e se cadastra. Os dados vão para um banco PostgreSQL, e uma área administrativa (com senha) mostra os inscritos e realiza o sorteio.

## Tecnologias

- **AWS EC2** (Ubuntu 24.04, t3.micro) - servidor
- **Docker + Docker Compose** - containers
- **Node.js + Express** - site e API
- **PostgreSQL 16** - banco de dados
- **GitHub** - código-fonte

## Estrutura

```
sorteio-lab/
├── docker-compose.yml    # "receita" que liga o site + banco
├── .env.example          # modelo das senhas (copiar para .env)
├── .gitignore            # o que NÃO vai para o GitHub
├── db/
│   └── init.sql          # cria as tabelas e os produtos
└── app/
    ├── Dockerfile        # como montar o container do site
    ├── package.json      # bibliotecas usadas
    ├── server.js         # o "cérebro" do site
    ├── public/
    │   └── index.html    # página pública (produtos + cadastro)
    └── privado/
        └── admin.html    # página do admin (exige senha)
```

## Como rodar no servidor

```bash
git clone <endereço-do-repositório>
cd sorteio-lab
cp .env.example .env
nano .env                  # troque as senhas
docker compose up -d --build
```

- Site: `http://IP-DO-SERVIDOR/`
- Admin: `http://IP-DO-SERVIDOR/admin`
- Teste de saúde: `http://IP-DO-SERVIDOR/saude`

## Comandos úteis

| Comando | O que faz |
|---|---|
| `docker compose ps` | Mostra os containers rodando |
| `docker compose logs -f site` | Mostra as mensagens do site |
| `docker compose down` | Desliga tudo (os dados continuam salvos) |
| `git pull && docker compose up -d --build` | Atualiza com a versão nova do GitHub |
