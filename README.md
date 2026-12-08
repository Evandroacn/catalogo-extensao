# Catálogo de Atividades de Pensamento Computacional — UFC

Trabalho Prático de Implementação da disciplina de **Banco de Dados I**

## Requisitos de ambiente
- Node.js (v18+)
- PostgreSQL (v14+) e pgAdmin 4

## Estrutura do Banco de Dados
O banco `catalogo_ufc` possui **6 tabelas**, **6 chaves primárias** e **8 chaves estrangeiras** (`Usuario`, `Atividade`, `Avaliacao`, `Comentario`, `Historico` e `Notificacao`).

## Como executar o projeto

### 1. Configurar o banco no PostgreSQL (pgAdmin)
1. Crie um banco de dados chamado `catalogo_ufc`.
2. Abra a **Query Tool** no banco criado.
3. Execute o script `backend/sql/banco_completo.sql` (criação das tabelas + dados iniciais de seed).

### 2. Configurar e iniciar o Backend (API Node.js + Express)
```bash
cd backend
npm install
```