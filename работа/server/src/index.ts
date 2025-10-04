import Fastify from 'fastify';
import fastifyCors from '@fastify/cors';
import { Pool } from 'pg';
import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const server = Fastify({ logger: true });
server.register(fastifyCors, { origin: true });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

const IP_SALT = process.env.IP_SALT || 'please-change-me';
const TRUST_PROXY = process.env.TRUST_PROXY === 'true';

// helper: normalize and hash IP
function normalizeIpFromRequest(req: any): string {
  const xff = (req.headers && (req.headers['x-forwarded-for'] || req.headers['X-Forwarded-For'])) as string | undefined;
  let ip = '';
  if (TRUST_PROXY && xff) {
    ip = xff.split(',')[0].trim();
  } else {
    ip = req.socket?.remoteAddress || req.ip || '';
  }
  if (!ip) return '';
  // strip IPv6 prefix
  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');
  return ip;
}
function hashIp(ip: string): string {
  return crypto.createHmac('sha256', IP_SALT).update(ip).digest('hex').slice(0, 64);
}

server.get('/healthz', async () => ({ ok: true }));

/**
 * GET /ideas
 * Returns ideas with vote counts and whether current IP voted
 */
server.get('/ideas', async (req, reply) => {
  const rawIp = normalizeIpFromRequest(req);
  const ipHash = hashIp(rawIp);

  const sql = `
    SELECT
      i.id,
      i.title,
      i.description,
      i.created_at,
      COALESCE(vc.votes, 0) AS votes,
      CASE WHEN v_ex.ip_hash IS NULL THEN false ELSE true END AS voted
    FROM ideas i
    LEFT JOIN (
      SELECT idea_id, COUNT(*) AS votes FROM votes GROUP BY idea_id
    ) vc ON vc.idea_id = i.id
    LEFT JOIN votes v_ex ON v_ex.idea_id = i.id AND v_ex.ip_hash = $1
    ORDER BY votes DESC, i.created_at DESC;
  `;
  const { rows } = await pool.query(sql, [ipHash]);
  return reply.send({ ideas: rows });
});

/**
 * POST /ideas/:id/vote
 */
server.post('/ideas/:id/vote', async (req, reply) => {
  const ideaId = Number((req.params as any).id);
  if (!ideaId || isNaN(ideaId)) return reply.code(400).send({ message: 'Bad idea id' });

  const rawIp = normalizeIpFromRequest(req);
  const ipHash = hashIp(rawIp);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO ip_counters (ip_hash, count) VALUES ($1, 0) ON CONFLICT (ip_hash) DO NOTHING;`,
      [ipHash]
    );

    const r = await client.query(`SELECT count FROM ip_counters WHERE ip_hash = $1 FOR UPDATE;`, [ipHash]);
    const currentCount = (r.rows[0] && r.rows[0].count) ? Number(r.rows[0].count) : 0;

    if (currentCount >= 10) {
      await client.query('ROLLBACK');
      return reply.code(409).send({ code: 'LIMIT_EXCEEDED', message: 'IP reached maximum 10 votes' });
    }

    const dup = await client.query(
      `SELECT 1 FROM votes WHERE idea_id = $1 AND ip_hash = $2 LIMIT 1;`,
      [ideaId, ipHash]
    );
    if (dup.rowCount > 0) {
      await client.query('ROLLBACK');
      return reply.code(409).send({ code: 'ALREADY_VOTED', message: 'Already voted for this idea' });
    }

    await client.query(`INSERT INTO votes (idea_id, ip_hash) VALUES ($1, $2);`, [ideaId, ipHash]);
    await client.query(`UPDATE ip_counters SET count = count + 1 WHERE ip_hash = $1;`, [ipHash]);

    await client.query('COMMIT');

    const r2 = await pool.query(`SELECT COUNT(*)::int AS votes FROM votes WHERE idea_id = $1;`, [ideaId]);
    return reply.send({ votes: r2.rows[0].votes });
  } catch (err) {
    await client.query('ROLLBACK');
    server.log.error(err);
    return reply.code(500).send({ message: 'Internal error' });
  } finally {
    client.release();
  }
});

const start = async () => {
  try {
    await server.listen({ port: Number(process.env.PORT) || 3000, host: '0.0.0.0' });
    console.log('Server started');
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};
start();
