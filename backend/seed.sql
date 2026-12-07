-- Usuários iniciais (ID 1 = Profa. Mara, ID 2 e 3 = Bolsistas, ID 4 = Inativo)
INSERT INTO Usuario (nome, email, senha_hash, telefone, matricula, status_conta) VALUES
('Profa. Mara Franklin Bonates', 'mara.franklin@ufc.br', 'ufc2025', '(85) 99218-4887', '100001', 'ativa'),
('Francisco Ulisses Silva', 'ulisses.silva@ufc.br', 'ufc2025', '(85) 99123-4567', '512345', 'ativa'),
('Maria Jéssica Rocha', 'jessica.rocha@ufc.br', 'ufc2025', '(85) 99876-5432', '523456', 'ativa'),
('Rafael Lima Oliveira', 'rafael.lima@ufc.br', 'ufc2025', '(85) 98765-4321', '498765', 'inativa');

-- Atividades em todos os status
INSERT INTO Atividade (titulo, materia, formato, nivel_ensino, qtd_aulas, materiais, conteudo_plano, status, enviado_em, usuario_id) VALUES
(
  'Receita de Bolo com Algoritmo',
  'Matemática',
  'Desplugada',
  'Anos Finais',
  1,
  'Papel A4, Canetas coloridas, Cartões numerados',
  E'Ordenar e corrigir passos de uma receita ilustrada para entender sequência, ambiguidade e depuração.\n\n## Objetivos\n- Compreender o conceito de algoritmo no cotidiano.\n- Identificar instruções ambíguas e corrigi-las em grupo.\n\n## Desenvolvimento\n1. Divida a turma em grupos de 4 alunos.\n2. Entregue os cartões com etapas embaralhadas da receita.\n3. Peça que ordenem e testem o passo a passo.',
  'publicada',
  CURRENT_TIMESTAMP - INTERVAL '5 days',
  2
),
(
  'Caça aos Bits: Introdução aos Números Binários',
  'Matemática',
  'Desplugada',
  'Anos Finais',
  1,
  'Cartões com pontos (1, 2, 4, 8, 16), Quadro branco',
  E'Explorar representação binária usando cartões com potências de 2 sem precisar de computadores.\n\n## Etapas\n1. Apresente os 5 cartões virados para baixo.\n2. Desafie os alunos a formar datas de aniversário apenas virando cartões.',
  'publicada',
  CURRENT_TIMESTAMP - INTERVAL '3 days',
  3
),
(
  'Labirinto em Blocos no Scratch',
  'Computação',
  'Plugada',
  'Ensino Médio',
  2,
  'Computador, Projetor, Acesso ao Scratch',
  E'Construir um jogo de labirinto utilizando estruturas condicionais e laços de repetição.\n\n## Roteiro\n- Criar o cenário do labirinto.\n- Programar movimentação pelas setas.\n- Detectar colisão com as paredes.',
  'em_revisao',
  CURRENT_TIMESTAMP - INTERVAL '2 days',
  2
),
(
  'Caça-Palavras de Padrões Textuais',
  'Português',
  'Desplugada',
  'Anos Iniciais',
  1,
  'Folhas impressas, Lápis de cor',
  E'Identificar padrões de rimas e sílabas em poemas curtos para introduzir reconhecimento de padrões.\n\n## Passo a passo\n- Ler o poema coletivamente.\n- Sublinhar repetições com cores iguais.',
  'rascunho',
  NULL,
  3
),
(
  'Oficina Piloto de Fluxogramas (2024)',
  'Interdisciplinar',
  'Desplugada',
  'Ensino Médio',
  2,
  'Cartolina, Post-its, Fita adesiva',
  E'Atividade piloto descontinuada usada para demonstração de exclusão e reativação na aba Arquivadas.',
  'arquivada',
  CURRENT_TIMESTAMP - INTERVAL '20 days',
  2
);

-- Avaliação e Comentário de exemplo
INSERT INTO Avaliacao (decisao, comentario_geral, usuario_id, atividade_id) VALUES
('aprovar', 'Excelente clareza nos passos e ótima adaptação para escolas sem laboratório.', 1, 1);

INSERT INTO Comentario (campo_avaliado, texto, avaliacao_id) VALUES
('plano_de_aula', 'Ótima divisão de tempo por etapa.', 1);

-- Histórico inicial
INSERT INTO Historico (acao, campo_alterado, usuario_id, atividade_id) VALUES
('criada', 'Cadastro inicial da atividade', 2, 1),
('enviada_revisao', 'Submetida para avaliação', 2, 1),
('aprovada', 'Aprovada e publicada no catálogo', 1, 1),
('criada', 'Cadastro inicial da atividade', 2, 3),
('enviada_revisao', 'Submetida para avaliação', 2, 3);

-- Notificações iniciais
INSERT INTO Notificacao (tipo, lida, usuario_id, atividade_id) VALUES
('submetida', FALSE, 1, 3),
('publicada', TRUE,  1, 1),
('publicada', FALSE, 2, 1),
('criada',    TRUE,  2, 3);