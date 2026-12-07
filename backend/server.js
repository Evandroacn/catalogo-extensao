require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { Pool } = require('pg')

const app = express()
app.use(cors())
app.use(express.json())

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'catalogo_ufc',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
})

/* -------------------- Helpers de mapeamento -------------------- */

function toInt(value, fallback = 1) {
  const n = Number.parseInt(String(value), 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function mapUser(row) {
  const active = row.status_conta === 'ativa'
  const role = !active ? 'ex-bolsista' : row.id_usuario === 1 ? 'admin' : 'bolsista'
  return {
    id: String(row.id_usuario),
    name: row.nome,
    email: row.email,
    role,
    phone: row.telefone || undefined,
    matricula: row.matricula || undefined,
    active,
    joinedAt: new Date().toISOString(),
  }
}

function extractSummary(conteudoPlano) {
  if (!conteudoPlano) return ''
  const firstLine = conteudoPlano
    .split('\n')
    .map((line) => line.replace(/^#+\s*/, '').trim())
    .find(Boolean)
  return (firstLine || '').slice(0, 180)
}

function mapActivity(row, extra = {}) {
  const materials = row.materiais
    ? row.materiais
        .split(/[\n,]/)
        .map((m) => m.trim())
        .filter(Boolean)
    : []

  const now = new Date().toISOString()
  return {
    id: String(row.id_atividade),
    title: row.titulo,
    summary: extractSummary(row.conteudo_plano),
    description: row.conteudo_plano || '',
    type: row.formato === 'Plugada' ? 'Plugada' : 'Desplugada',
    subjects: row.materia ? [row.materia] : [],
    schoolLevels: row.nivel_ensino ? [row.nivel_ensino] : [],
    bnccCodes: [],
    relatedContents: [],
    durationMinutes: (Number(row.qtd_aulas) || 1) * 50,
    sequence: Number(row.qtd_aulas) > 1 ? `${row.qtd_aulas} encontros` : 'Aula única',
    pillars: ['Algoritmos'],
    materials,
    objectives: [],
    authorId: String(row.usuario_id),
    authorName: row.autor_nome || 'Equipe do Projeto',
    status: row.status,
    attachments: [],
    createdAt: row.enviado_em ? new Date(row.enviado_em).toISOString() : now,
    updatedAt: row.enviado_em ? new Date(row.enviado_em).toISOString() : now,
    submittedAt: row.enviado_em ? new Date(row.enviado_em).toISOString() : undefined,
    publishedAt: row.status === 'publicada' && row.enviado_em ? new Date(row.enviado_em).toISOString() : undefined,
    ...extra,
  }
}

function mapNotification(row) {
  const mapByType = {
    publicada: {
      kind: 'success',
      title: 'Atividade publicada',
      message: `A atividade "${row.atividade_titulo}" foi aprovada e publicada.`,
      link: `/atividade/${row.atividade_id}`,
    },
    submetida: {
      kind: 'warning',
      title: 'Nova atividade para revisão',
      message: `A atividade "${row.atividade_titulo}" aguarda avaliação.`,
      link: `/painel/atividade/${row.atividade_id}/revisar`,
    },
    devolvida: {
      kind: 'error',
      title: 'Atividade devolvida para ajustes',
      message: `A atividade "${row.atividade_titulo}" recebeu comentários de revisão.`,
      link: `/painel/atividade/${row.atividade_id}/editar`,
    },
    arquivada: {
      kind: 'info',
      title: 'Atividade arquivada',
      message: `A atividade "${row.atividade_titulo}" foi arquivada.`,
      link: `/atividade/${row.atividade_id}`,
    },
    editada: {
      kind: 'info',
      title: 'Atividade editada',
      message: `Houve alterações na atividade "${row.atividade_titulo}".`,
      link: `/painel/atividade/${row.atividade_id}/editar`,
    },
    criada: {
      kind: 'info',
      title: 'Nova atividade criada',
      message: `A atividade "${row.atividade_titulo}" foi iniciada como rascunho.`,
      link: `/painel/atividade/${row.atividade_id}/editar`,
    },
  }
  const meta = mapByType[row.tipo] || mapByType.criada
  return {
    id: String(row.id_notificacao),
    userId: String(row.usuario_id),
    kind: meta.kind,
    event: row.tipo,
    title: meta.title,
    message: meta.message,
    read: Boolean(row.lida),
    createdAt: new Date(row.criada_em).toISOString(),
    link: meta.link,
  }
}

/* ==================== ROTAS DE SAÚDE ==================== */

app.get('/api/health', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT NOW() AS agora')
    res.json({ ok: true, postgres: rows[0].agora })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==================== USUÁRIOS E LOGIN ==================== */

// SELECT #1 — Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body
    console.log('[SQL SELECT] Login buscando usuário por e-mail:', email)
    const { rows } = await pool.query(
      'SELECT * FROM Usuario WHERE LOWER(email) = LOWER($1)',
      [String(email || '').trim()],
    )
    const row = rows[0]
    if (!row || row.senha_hash !== password) {
      return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' })
    }
    if (row.status_conta !== 'ativa') {
      return res.status(403).json({
        code: 'INACTIVE_USER',
        message: 'Sua conta está desativada. Entre em contato com a coordenação do projeto.',
      })
    }
    res.json({
      token: `sessao-${row.id_usuario}`,
      user: mapUser(row),
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// SELECT #2 — Listar membros com filtros opcionais
app.get('/api/members', async (req, res) => {
  try {
    const { search, active } = req.query
    const conditions = []
    const params = []

    if (active === 'true') conditions.push(`status_conta = 'ativa'`)
    if (active === 'false') conditions.push(`status_conta = 'inativa'`)
    if (search) {
      params.push(`%${String(search).trim()}%`)
      conditions.push(`(nome ILIKE $${params.length} OR email ILIKE $${params.length})`)
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    console.log('[SQL SELECT] Listando membros:', where || 'todos')
    const { rows } = await pool.query(`SELECT * FROM Usuario ${where} ORDER BY id_usuario ASC`, params)
    res.json(rows.map(mapUser))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// SELECT #3 + SELECT #4 + INSERT #1 — Cadastrar novo usuário validando e-mail e matrícula
app.post('/api/members', async (req, res) => {
  try {
    const { name, email, matricula, phone, password } = req.body
    const cleanEmail = String(email || '').trim().toLowerCase()
    const cleanMatricula = String(matricula || '').replace(/\D/g, '')

    console.log('[SQL SELECT] Verificando se e-mail já existe:', cleanEmail)
    const byEmail = await pool.query('SELECT id_usuario FROM Usuario WHERE LOWER(email) = LOWER($1)', [cleanEmail])
    if (byEmail.rows.length > 0) {
      return res.status(409).json({ code: 'EMAIL_IN_USE', message: 'Já existe um usuário cadastrado com este e-mail.' })
    }

    if (cleanMatricula) {
      console.log('[SQL SELECT] Verificando se matrícula já existe:', cleanMatricula)
      const byMat = await pool.query('SELECT id_usuario FROM Usuario WHERE matricula = $1', [cleanMatricula])
      if (byMat.rows.length > 0) {
        return res.status(409).json({ code: 'MATRICULA_IN_USE', message: 'Já existe um usuário cadastrado com esta matrícula.' })
      }
    }

    console.log('[SQL INSERT] Criando novo usuário:', name)
    const { rows } = await pool.query(
      `INSERT INTO Usuario (nome, email, senha_hash, telefone, matricula, status_conta)
       VALUES ($1, $2, $3, $4, $5, 'ativa')
       RETURNING *`,
      [String(name || '').trim(), cleanEmail, password || 'ufc2025', phone || null, cleanMatricula || null],
    )
    res.status(201).json(mapUser(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE #1 — Ativar/desativar conta de usuário
app.patch('/api/members/:id/status', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    if (id === 1) {
      return res.status(403).json({ message: 'Não é possível desativar a conta principal da coordenação.' })
    }
    console.log('[SQL UPDATE] Alternando status_conta do usuário:', id)
    const { rows } = await pool.query(
      `UPDATE Usuario
       SET status_conta = CASE WHEN status_conta = 'ativa' THEN 'inativa' ELSE 'ativa' END
       WHERE id_usuario = $1
       RETURNING *`,
      [id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Membro não encontrado.' })
    res.json(mapUser(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE — Editar dados pessoais
app.patch('/api/users/:id', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    const { name, phone, matricula } = req.body
    console.log('[SQL UPDATE] Atualizando perfil do usuário:', id)
    const { rows } = await pool.query(
      `UPDATE Usuario
       SET nome = COALESCE($1, nome),
           telefone = COALESCE($2, telefone),
           matricula = COALESCE($3, matricula)
       WHERE id_usuario = $4
       RETURNING *`,
      [name?.trim() || null, phone?.trim() || null, matricula?.trim() || null, id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Usuário não encontrado.' })
    res.json(mapUser(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE — Alterar e-mail
app.patch('/api/users/:id/email', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    const { newEmail, currentPassword } = req.body
    const current = await pool.query('SELECT * FROM Usuario WHERE id_usuario = $1', [id])
    if (!current.rows[0]) return res.status(404).json({ message: 'Usuário não encontrado.' })
    if (current.rows[0].senha_hash !== currentPassword) {
      return res.status(401).json({ code: 'WRONG_PASSWORD', message: 'Senha atual incorreta.' })
    }
    const { rows } = await pool.query(
      'UPDATE Usuario SET email = $1 WHERE id_usuario = $2 RETURNING *',
      [String(newEmail).trim().toLowerCase(), id],
    )
    res.json(mapUser(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE — Alterar senha
app.patch('/api/users/:id/password', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    const { currentPassword, newPassword } = req.body
    const current = await pool.query('SELECT * FROM Usuario WHERE id_usuario = $1', [id])
    if (!current.rows[0]) return res.status(404).json({ message: 'Usuário não encontrado.' })
    if (current.rows[0].senha_hash !== currentPassword) {
      return res.status(401).json({ code: 'WRONG_PASSWORD', message: 'Senha atual incorreta.' })
    }
    await pool.query('UPDATE Usuario SET senha_hash = $1 WHERE id_usuario = $2', [newPassword, id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// DELETE — Remover usuário
app.delete('/api/members/:id', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    console.log('[SQL DELETE] Removendo usuário:', id)
    await pool.query('DELETE FROM Usuario WHERE id_usuario = $1', [id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

/* ==================== ATIVIDADES ==================== */

// SELECT #5 — Listar atividades (públicas ou internas) com filtros combinados
app.get('/api/activities', async (req, res) => {
  try {
    const { isPublic, search, types, subjects, schoolLevels, statuses, durationMinutes, pillars } = req.query
    const conditions = []
    const params = []

    if (isPublic === 'true') {
      conditions.push(`a.status = 'publicada'`)
    } else if (statuses) {
      const list = String(statuses).split(',').filter(Boolean)
      if (list.length) {
        params.push(list)
        conditions.push(`a.status = ANY($${params.length}::text[])`)
      }
    }

    if (search) {
      params.push(`%${String(search).trim()}%`)
      const idx = params.length
      conditions.push(
        `(a.titulo ILIKE $${idx} OR a.materia ILIKE $${idx} OR a.conteudo_plano ILIKE $${idx} OR a.materiais ILIKE $${idx})`,
      )
    }
    if (types) {
      params.push(String(types).split(','))
      conditions.push(`a.formato = ANY($${params.length}::text[])`)
    }
    if (subjects) {
      params.push(String(subjects).split(','))
      conditions.push(`a.materia = ANY($${params.length}::text[])`)
    }
    if (schoolLevels) {
      params.push(String(schoolLevels).split(','))
      conditions.push(`a.nivel_ensino = ANY($${params.length}::text[])`)
    }
    if (durationMinutes) {
      const qtds = String(durationMinutes)
        .split(',')
        .map((m) => Math.max(1, Math.round(Number(m) / 50)))
      params.push(qtds)
      conditions.push(`a.qtd_aulas = ANY($${params.length}::int[])`)
    }
    if (pillars) {
      for (const p of String(pillars).split(',').filter(Boolean)) {
        params.push(`%${p}%`)
        const idx = params.length
        conditions.push(`(a.titulo ILIKE $${idx} OR a.conteudo_plano ILIKE $${idx})`)
      }
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    console.log('[SQL SELECT] Listando atividades:', where || 'todas')
    const { rows } = await pool.query(
      `SELECT a.*, u.nome AS autor_nome
       FROM Atividade a
       JOIN Usuario u ON u.id_usuario = a.usuario_id
       ${where}
       ORDER BY a.id_atividade DESC`,
      params,
    )
    const items = rows.map((r) => mapActivity(r))
    res.json({ items, total: items.length })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// SELECT #6 — Detalhe de uma atividade + última avaliação e comentários por campo
app.get('/api/activities/:id', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    console.log('[SQL SELECT] Buscando atividade por ID:', id)
    const { rows } = await pool.query(
      `SELECT a.*, u.nome AS autor_nome
       FROM Atividade a
       JOIN Usuario u ON u.id_usuario = a.usuario_id
       WHERE a.id_atividade = $1`,
      [id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Atividade não encontrada.' })

    const aval = await pool.query(
      `SELECT av.*, u.nome AS avaliador_nome
       FROM Avaliacao av
       JOIN Usuario u ON u.id_usuario = av.usuario_id
       WHERE av.atividade_id = $1
       ORDER BY av.avaliado_em DESC
       LIMIT 1`,
      [id],
    )

    let extra = {}
    if (aval.rows[0]) {
      const coms = await pool.query(
        'SELECT campo_avaliado, texto FROM Comentario WHERE avaliacao_id = $1',
        [aval.rows[0].id_avaliacao],
      )
      const fieldComments = {}
      coms.rows.forEach((c) => {
        fieldComments[c.campo_avaliado] = c.texto
      })
      extra = {
        reviewNotes: aval.rows[0].comentario_geral || undefined,
        fieldComments: Object.keys(fieldComments).length ? fieldComments : undefined,
        reviewedByName: aval.rows[0].avaliador_nome,
        reviewedAt: new Date(aval.rows[0].avaliado_em).toISOString(),
      }
    }

    res.json(mapActivity(rows[0], extra))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// INSERT #2 — Criar nova atividade (rascunho) + registrar no Histórico
app.post('/api/activities', async (req, res) => {
  try {
    const { data = {}, author = {} } = req.body
    const userId = toInt(author.id, 1)
    const qtdAulas = Math.max(1, Math.round((Number(data.durationMinutes) || 50) / 50))
    const conteudo = [data.summary, data.description]
      .filter(Boolean)
      .filter((v, i, arr) => i === 0 || !arr[0].includes(v))
      .join('\n\n')

    console.log('[SQL INSERT] Criando nova atividade:', data.title)
    const { rows } = await pool.query(
      `INSERT INTO Atividade (titulo, materia, formato, nivel_ensino, qtd_aulas, materiais, conteudo_plano, status, usuario_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'rascunho', $8)
       RETURNING *`,
      [
        data.title || 'Nova atividade',
        data.subjects?.[0] || 'Interdisciplinar',
        data.type || 'Desplugada',
        data.schoolLevels?.[0] || 'Anos Finais',
        qtdAulas,
        Array.isArray(data.materials) ? data.materials.join(', ') : '',
        data.description || conteudo || '',
        userId,
      ],
    )

    await pool.query(
      'INSERT INTO Historico (acao, campo_alterado, usuario_id, atividade_id) VALUES ($1, $2, $3, $4)',
      ['criada', 'Criação do rascunho', userId, rows[0].id_atividade],
    )

    res.status(201).json(mapActivity({ ...rows[0], autor_nome: author.name || 'Equipe' }))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE #2 — Atualizar campos de uma atividade + registrar no Histórico
app.patch('/api/activities/:id', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    const { data = {}, actor = {} } = req.body
    const userId = toInt(actor.id, 1)
    const qtdAulas = Math.max(1, Math.round((Number(data.durationMinutes) || 50) / 50))

    console.log('[SQL UPDATE] Atualizando atividade ID:', id)
    const { rows } = await pool.query(
      `UPDATE Atividade
       SET titulo = $1,
           materia = $2,
           formato = $3,
           nivel_ensino = $4,
           qtd_aulas = $5,
           materiais = $6,
           conteudo_plano = $7
       WHERE id_atividade = $8
       RETURNING *`,
      [
        data.title || 'Atividade sem título',
        data.subjects?.[0] || 'Interdisciplinar',
        data.type || 'Desplugada',
        data.schoolLevels?.[0] || 'Anos Finais',
        qtdAulas,
        Array.isArray(data.materials) ? data.materials.join(', ') : '',
        data.description || data.summary || '',
        id,
      ],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Atividade não encontrada.' })

    await pool.query(
      'INSERT INTO Historico (acao, campo_alterado, usuario_id, atividade_id) VALUES ($1, $2, $3, $4)',
      ['editada', 'Atualização de dados e plano de aula', userId, id],
    )

    res.json(mapActivity({ ...rows[0], autor_nome: actor.name }))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE + INSERT — Submeter atividade para revisão + Histórico + Notificação
app.post('/api/activities/:id/submit', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    const userId = toInt(req.body?.actor?.id, 1)

    console.log('[SQL UPDATE] Submetendo atividade para revisão:', id)
    const { rows } = await pool.query(
      `UPDATE Atividade
       SET status = 'em_revisao', enviado_em = CURRENT_TIMESTAMP
       WHERE id_atividade = $1
       RETURNING *`,
      [id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Atividade não encontrada.' })

    await pool.query(
      'INSERT INTO Historico (acao, campo_alterado, usuario_id, atividade_id) VALUES ($1, $2, $3, $4)',
      ['enviada_revisao', 'Enviada para avaliação da coordenação', userId, id],
    )
    await pool.query(
      'INSERT INTO Notificacao (tipo, lida, usuario_id, atividade_id) VALUES ($1, FALSE, 1, $2)',
      ['submetida', id],
    )

    res.json(mapActivity(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// INSERT #3 (Avaliacao + Comentario + Historico + Notificacao) + UPDATE (Atividade)
app.post('/api/activities/:id/review', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    const { decision, reviewer = {}, notes, fieldComments = {} } = req.body
    const reviewerId = toInt(reviewer.id, 1)
    const nextStatus = decision === 'aprovar' ? 'publicada' : 'devolvida'

    console.log(`[SQL UPDATE + INSERT] Avaliando atividade ${id} -> ${decision}`)
    const { rows } = await pool.query(
      'UPDATE Atividade SET status = $1 WHERE id_atividade = $2 RETURNING *',
      [nextStatus, id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Atividade não encontrada.' })

    const aval = await pool.query(
      `INSERT INTO Avaliacao (decisao, comentario_geral, usuario_id, atividade_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [decision, notes || null, reviewerId, id],
    )

    for (const [campo, texto] of Object.entries(fieldComments)) {
      if (String(texto || '').trim()) {
        await pool.query(
          'INSERT INTO Comentario (campo_avaliado, texto, avaliacao_id) VALUES ($1, $2, $3)',
          [campo, String(texto).trim(), aval.rows[0].id_avaliacao],
        )
      }
    }

    await pool.query(
      'INSERT INTO Historico (acao, campo_alterado, usuario_id, atividade_id) VALUES ($1, $2, $3, $4)',
      [decision === 'aprovar' ? 'aprovada' : 'devolvida', notes || `Decisão: ${decision}`, reviewerId, id],
    )
    await pool.query(
      'INSERT INTO Notificacao (tipo, lida, usuario_id, atividade_id) VALUES ($1, FALSE, $2, $3)',
      [decision === 'aprovar' ? 'publicada' : 'devolvida', rows[0].usuario_id, id],
    )

    res.json(mapActivity(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Transições de status (despublicar, arquivar, reativar)
async function changeActivityStatus(req, res, status, action, note) {
  try {
    const id = toInt(req.params.id, 0)
    const userId = toInt(req.body?.actor?.id, 1)
    console.log(`[SQL UPDATE] Alterando status da atividade ${id} para ${status}`)
    const { rows } = await pool.query(
      'UPDATE Atividade SET status = $1 WHERE id_atividade = $2 RETURNING *',
      [status, id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Atividade não encontrada.' })
    await pool.query(
      'INSERT INTO Historico (acao, campo_alterado, usuario_id, atividade_id) VALUES ($1, $2, $3, $4)',
      [action, note, userId, id],
    )
    res.json(mapActivity(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

app.post('/api/activities/:id/unpublish', (req, res) =>
  changeActivityStatus(req, res, 'rascunho', 'despublicada', 'Despublicada da vitrine'),
)
app.post('/api/activities/:id/archive', (req, res) =>
  changeActivityStatus(req, res, 'arquivada', 'arquivada', 'Movida para arquivadas'),
)
app.post('/api/activities/:id/reactivate', (req, res) =>
  changeActivityStatus(req, res, 'rascunho', 'reativada', 'Reativada como rascunho'),
)

// DELETE #1 — Exclusão real no banco (remove em cascata avaliações, comentários, histórico e notificações)
app.delete('/api/activities/:id', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    console.log('[SQL DELETE] Excluindo definitivamente atividade ID:', id)
    const result = await pool.query('DELETE FROM Atividade WHERE id_atividade = $1', [id])
    if (result.rowCount === 0) return res.status(404).json({ message: 'Atividade não encontrada.' })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// SELECT #7 — Histórico cronológico da atividade com JOIN Usuario
app.get('/api/activities/:id/history', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    console.log('[SQL SELECT] Buscando histórico da atividade:', id)
    const { rows } = await pool.query(
      `SELECT h.*, u.nome AS actor_name
       FROM Historico h
       JOIN Usuario u ON u.id_usuario = h.usuario_id
       WHERE h.atividade_id = $1
       ORDER BY h.ocorrido_em DESC`,
      [id],
    )
    res.json(
      rows.map((r) => ({
        id: String(r.id_historico),
        activityId: String(r.atividade_id),
        action: r.acao,
        actorName: r.actor_name,
        at: new Date(r.ocorrido_em).toISOString(),
        note: r.campo_alterado || undefined,
      })),
    )
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

/* ==================== NOTIFICAÇÕES ==================== */

// SELECT #8 — Listar notificações do usuário com JOIN Atividade
app.get('/api/notifications', async (req, res) => {
  try {
    const userId = toInt(req.query.userId, 1)
    console.log('[SQL SELECT] Listando notificações do usuário:', userId)
    const { rows } = await pool.query(
      `SELECT n.*, a.titulo AS atividade_titulo
       FROM Notificacao n
       JOIN Atividade a ON a.id_atividade = n.atividade_id
       WHERE n.usuario_id = $1
       ORDER BY n.criada_em DESC`,
      [userId],
    )
    res.json(rows.map(mapNotification))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE #3 — Marcar uma notificação como lida
app.patch('/api/notifications/:id/read', async (req, res) => {
  try {
    const id = toInt(req.params.id, 0)
    console.log('[SQL UPDATE] Marcando notificação como lida:', id)
    const { rows } = await pool.query(
      `UPDATE Notificacao n
       SET lida = TRUE
       FROM Atividade a
       WHERE n.id_notificacao = $1 AND a.id_atividade = n.atividade_id
       RETURNING n.*, a.titulo AS atividade_titulo`,
      [id],
    )
    if (!rows[0]) return res.status(404).json({ message: 'Notificação não encontrada.' })
    res.json(mapNotification(rows[0]))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// UPDATE — Marcar todas como lidas
app.patch('/api/notifications/read-all', async (req, res) => {
  try {
    const userId = toInt(req.body?.userId, 1)
    console.log('[SQL UPDATE] Marcando todas notificações como lidas para usuário:', userId)
    await pool.query('UPDATE Notificacao SET lida = TRUE WHERE usuario_id = $1', [userId])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// DELETE #2 — Remover todas as notificações já lidas do usuário
app.delete('/api/notifications/read', async (req, res) => {
  try {
    const userId = toInt(req.query.userId, 1)
    console.log('[SQL DELETE] Removendo notificações lidas do usuário:', userId)
    const result = await pool.query('DELETE FROM Notificacao WHERE usuario_id = $1 AND lida = TRUE', [userId])
    res.json({ ok: true, deleted: result.rowCount })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

const PORT = Number(process.env.PORT || 3001)
app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}/api/health`)
})