
const { Pool } = require('pg');

// Verificar se existe uma URL de conexão com o Neon
const usarNeon = Boolean(process.env.DATABASE_URL?.trim());

let pool;

if (usarNeon) {
    // Conexão com PostgreSQL na nuvem (Neon)
    pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: {
            rejectUnauthorized: true
        }
    });

} else {
    // Conexão com PostgreSQL local
    pool = new Pool({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || 'pix_facil',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD
    });
}

// Exportar conexão
module.exports = pool;
