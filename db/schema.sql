-- App Eneagrama: esquema para MySQL 8+ ou MariaDB 10.6+
-- Rodar uma vez no banco novo:  mysql -u USUARIO -p NOME_DO_BANCO < db/schema.sql

CREATE TABLE IF NOT EXISTS usuarios (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NULL UNIQUE,            -- NULL enquanto a pessoa não salva o acesso por e-mail
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessoes (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,  -- sha256 do token do cookie (o token em si nunca é gravado)
  usuario_id CHAR(36) NOT NULL,
  expira_em DATETIME NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (usuario_id),
  CONSTRAINT fk_sessao_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS links_acesso (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  usuario_id CHAR(36) NULL,                  -- sessão anônima que pediu o link (para juntar os testes)
  proximo VARCHAR(200) NOT NULL DEFAULT '/minha-conta',
  expira_em DATETIME NOT NULL,
  usado_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (email, criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS instituicoes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nome VARCHAR(200) NOT NULL,
  tipo ENUM('empresa', 'escola') NOT NULL DEFAULT 'empresa',
  gestor_email VARCHAR(255) NOT NULL,
  codigo_convite VARCHAR(20) NOT NULL UNIQUE,
  creditos INT UNSIGNED NOT NULL DEFAULT 0,
  criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (gestor_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS avaliacoes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usuario_id CHAR(36) NOT NULL,
  instituicao_id CHAR(36) NULL,
  pessoa JSON NOT NULL,                      -- nome, tratamento, faixa, contexto, papel, objetivo
  respostas JSON NOT NULL,                   -- lik, par, tb
  resultado JSON NULL,                       -- saída de calcular()
  status ENUM('em_andamento', 'desempate', 'concluida') NOT NULL DEFAULT 'em_andamento',
  liberado TINYINT(1) NOT NULL DEFAULT 0,    -- relatório completo liberado
  liberado_por ENUM('pagamento', 'credito', 'admin') NULL,
  consentimento_em DATETIME NOT NULL,
  criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  concluida_em DATETIME NULL,
  KEY (usuario_id),
  KEY (instituicao_id),
  CONSTRAINT fk_av_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_av_inst FOREIGN KEY (instituicao_id) REFERENCES instituicoes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS relatorios (
  id CHAR(36) NOT NULL PRIMARY KEY,
  avaliacao_id CHAR(36) NOT NULL,
  versao ENUM('gratuito', 'completo') NOT NULL,
  conteudo JSON NOT NULL,
  origem ENUM('ia', 'base') NOT NULL,
  erros JSON NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY (avaliacao_id, versao),
  CONSTRAINT fk_rel_av FOREIGN KEY (avaliacao_id) REFERENCES avaliacoes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pagamentos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  stripe_session_id VARCHAR(255) NOT NULL UNIQUE,
  tipo ENUM('relatorio', 'creditos') NOT NULL,
  avaliacao_id CHAR(36) NULL,
  instituicao_id CHAR(36) NULL,
  quantidade INT UNSIGNED NOT NULL DEFAULT 1,
  valor_centavos INT UNSIGNED NOT NULL,
  status ENUM('pendente', 'pago', 'falhou') NOT NULL DEFAULT 'pendente',
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pago_em DATETIME NULL,
  CONSTRAINT fk_pag_av FOREIGN KEY (avaliacao_id) REFERENCES avaliacoes (id) ON DELETE SET NULL,
  CONSTRAINT fk_pag_inst FOREIGN KEY (instituicao_id) REFERENCES instituicoes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
