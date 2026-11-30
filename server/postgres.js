function postgresSql(sql) {
  let index = 0
  return sql.replace(/\?/g, () => `$${++index}`)
}

class PostgresStatement {
  constructor(pool, sql) {
    this.pool = pool
    this.sql = postgresSql(sql)
  }

  async query(values) {
    let sql = this.sql
    if (/^\s*INSERT INTO (projects|posts|users|messages)\b/i.test(sql) && !/\bRETURNING\b/i.test(sql)) sql += ' RETURNING id'
    return this.pool.query(sql, values)
  }

  async all(...values) {
    return (await this.query(values)).rows
  }

  async get(...values) {
    return (await this.query(values)).rows[0]
  }

  async run(...values) {
    const result = await this.query(values)
    return { changes: result.rowCount, lastInsertRowid: result.rows[0]?.id }
  }
}

export class PostgresAdapter {
  constructor(pool) {
    this.pool = pool
  }

  prepare(sql) {
    return new PostgresStatement(this.pool, sql)
  }

  async writeBatch(revisionWrite, statements) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const [check, ...args] = revisionWrite
      if (!(await new PostgresStatement(client, check).run(...args)).changes) {
        await client.query('ROLLBACK')
        return false
      }
      for (const [sql, ...values] of statements) {
        await new PostgresStatement(client, sql).run(...values)
      }
      await client.query('COMMIT')
      return true
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  close() {
    return this.pool.end()
  }
}
