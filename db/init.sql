-- Cria as tabelas do sistema na PRIMEIRA vez que o banco liga.

-- Produtos que estao sendo sorteados
CREATE TABLE produtos (
    id          SERIAL PRIMARY KEY,
    nome        VARCHAR(100) NOT NULL,
    descricao   VARCHAR(300) NOT NULL,
    imagem      VARCHAR(10)  NOT NULL DEFAULT '🎁'
);

-- Pessoas que se cadastraram
CREATE TABLE participantes (
    id          SERIAL PRIMARY KEY,
    nome        VARCHAR(120) NOT NULL,
    email       VARCHAR(160) NOT NULL,
    telefone    VARCHAR(20),
    produto_id  INTEGER NOT NULL REFERENCES produtos(id),
    aceite_lgpd BOOLEAN NOT NULL,
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- a mesma pessoa so pode se inscrever uma vez em cada produto
    UNIQUE (email, produto_id)
);

-- Historico dos sorteios realizados
CREATE TABLE sorteios (
    id              SERIAL PRIMARY KEY,
    produto_id      INTEGER NOT NULL REFERENCES produtos(id),
    participante_id INTEGER NOT NULL REFERENCES participantes(id),
    sorteado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Produtos iniciais (pode editar a vontade)
INSERT INTO produtos (nome, descricao, imagem) VALUES
    ('Notebook',          'Notebook 15,6" com 16 GB de RAM e SSD de 512 GB', '💻'),
    ('Monitor 27"',       'Monitor Full HD de 27 polegadas',                 '🖥️'),
    ('Teclado mecânico',  'Teclado mecânico ABNT2 com iluminação',           '⌨️'),
    ('Mouse sem fio',     'Mouse sem fio ergonômico',                        '🖱️'),
    ('Headset gamer',     'Headset com microfone e som surround',            '🎧');
