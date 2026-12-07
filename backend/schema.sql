-- 1. USUARIO
CREATE TABLE Usuario (
    id_usuario   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome         VARCHAR(150) NOT NULL,
    email        VARCHAR(150) NOT NULL UNIQUE,
    senha_hash   VARCHAR(255) NOT NULL,
    telefone     VARCHAR(20),
    matricula    VARCHAR(20)  UNIQUE,
    status_conta VARCHAR(20)  NOT NULL DEFAULT 'ativa'
                 CHECK (status_conta IN ('ativa', 'inativa'))
);

-- 2. ATIVIDADE
CREATE TABLE Atividade (
    id_atividade   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo         VARCHAR(200) NOT NULL,
    materia        VARCHAR(100) NOT NULL,
    formato        VARCHAR(50),
    nivel_ensino   VARCHAR(50),
    qtd_aulas      INT CHECK (qtd_aulas > 0),
    materiais      TEXT,
    conteudo_plano TEXT,
    status         VARCHAR(20)  NOT NULL DEFAULT 'rascunho',
    enviado_em     TIMESTAMP,
    usuario_id     INT          NOT NULL,
    CONSTRAINT fk_atividade_usuario
        FOREIGN KEY (usuario_id) REFERENCES Usuario (id_usuario)
        ON DELETE CASCADE
);

-- 3. AVALIACAO
CREATE TABLE Avaliacao (
    id_avaliacao     INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    decisao          VARCHAR(30) NOT NULL,
    comentario_geral TEXT,
    avaliado_em      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_id       INT         NOT NULL,
    atividade_id     INT         NOT NULL,
    CONSTRAINT fk_avaliacao_usuario
        FOREIGN KEY (usuario_id)   REFERENCES Usuario (id_usuario)
        ON DELETE CASCADE,
    CONSTRAINT fk_avaliacao_atividade
        FOREIGN KEY (atividade_id) REFERENCES Atividade (id_atividade)
        ON DELETE CASCADE
);

-- 4. COMENTARIO
CREATE TABLE Comentario (
    id_comentario  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    campo_avaliado VARCHAR(100) NOT NULL,
    texto          TEXT         NOT NULL,
    avaliacao_id   INT          NOT NULL,
    CONSTRAINT fk_comentario_avaliacao
        FOREIGN KEY (avaliacao_id) REFERENCES Avaliacao (id_avaliacao)
        ON DELETE CASCADE
);

-- 5. HISTORICO
CREATE TABLE Historico (
    id_historico   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    acao           VARCHAR(50) NOT NULL,
    campo_alterado VARCHAR(100),
    ocorrido_em    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_id     INT         NOT NULL,
    atividade_id   INT         NOT NULL,
    CONSTRAINT fk_historico_usuario
        FOREIGN KEY (usuario_id)   REFERENCES Usuario (id_usuario)
        ON DELETE CASCADE,
    CONSTRAINT fk_historico_atividade
        FOREIGN KEY (atividade_id) REFERENCES Atividade (id_atividade)
        ON DELETE CASCADE
);

-- 6. NOTIFICACAO
CREATE TABLE Notificacao (
    id_notificacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo           VARCHAR(50) NOT NULL,
    lida           BOOLEAN     NOT NULL DEFAULT FALSE,
    criada_em      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_id     INT         NOT NULL,
    atividade_id   INT         NOT NULL,
    CONSTRAINT fk_notificacao_usuario
        FOREIGN KEY (usuario_id)   REFERENCES Usuario (id_usuario)
        ON DELETE CASCADE,
    CONSTRAINT fk_notificacao_atividade
        FOREIGN KEY (atividade_id) REFERENCES Atividade (id_atividade)
        ON DELETE CASCADE
);