const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Configura tu conexión PostgreSQL
const pool = new Pool({
  host: 'localhost',
  port: 5432,
   user: 'postgres',
password: 'bcibcibci',
  database: 'practica_clientes'
});

// Crear tabla si no existe
async function initDB() {
  const q = `
    CREATE TABLE IF NOT EXISTS clientes (
      rut VARCHAR(20) PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      edad INT NOT NULL
    )`;
  await pool.query(q);
}
initDB().catch(console.error);

// ---------------- ENDPOINTS -------------------

// GET todos los clientes o por query params
app.get('/clientes', async (req, res) => {
  try {
    let query = { text: 'SELECT * FROM clientes', values: [] };
    if (req.query.rut) {
      query = { text: 'SELECT * FROM clientes WHERE rut = $1', values: [req.query.rut] };
    } else if (req.query.edad) {
      query = { text: 'SELECT * FROM clientes WHERE edad = $1', values: [parseInt(req.query.edad)] };
    } else if (req.query.nombre) {
      query = { text: 'SELECT * FROM clientes WHERE nombre ILIKE $1', values: [req.query.nombre + '%'] };
    }

    const { rows } = await pool.query(query);
    if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: 'Cliente no existe' });
    res.json({ ok: true, data: rows });
  } catch (err) {
    res.status(500).json({ ok: false, mensaje: err.message });
  }
});

// POST crear cliente
app.post('/clientes', async (req, res) => {
  const { rut, nombre, edad } = req.body;
  if (!rut || !nombre || !edad || isNaN(edad)) return res.status(400).json({ ok: false, mensaje: 'Datos inválidos' });
  try {
    const q = { text: 'INSERT INTO clientes(rut, nombre, edad) VALUES($1,$2,$3) RETURNING *', values: [rut, nombre, edad] };
    const { rows } = await pool.query(q);
    res.status(201).json({ ok: true, data: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ ok: false, mensaje: 'RUT duplicado' });
    res.status(500).json({ ok: false, mensaje: err.message });
  }
});

// PUT modificar nombre
app.put('/clientes/:rut', async (req, res) => {
  const { nombre } = req.body;
  if (!nombre) return res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
  try {
    const q = { text: 'UPDATE clientes SET nombre=$1 WHERE rut=$2', values: [nombre, req.params.rut] };
    const result = await pool.query(q);
    if (result.rowCount === 0) return res.status(404).json({ ok: false, mensaje: 'Cliente no existe' });
    res.json({ ok: true, rowCount: result.rowCount, mensaje: 'Actualizado correctamente' });
  } catch (err) {
    res.status(500).json({ ok: false, mensaje: err.message });
  }
});

// DELETE eliminar por rut, edad o nombre
app.delete('/clientes', async (req, res) => {
  try {
    let q, msg;
    if (req.query.rut) {
      q = { text: 'DELETE FROM clientes WHERE rut=$1', values: [req.query.rut] };
      msg = 'Eliminado por RUT';
    } else if (req.query.nombre) {
      const check = await pool.query('SELECT * FROM clientes WHERE nombre=$1', [req.query.nombre]);
      if (check.rowCount > 1) return res.status(400).json({ ok: false, mensaje: 'Refinar criterio: hay más de uno' });
      q = { text: 'DELETE FROM clientes WHERE nombre=$1', values: [req.query.nombre] };
      msg = 'Eliminado por nombre';
    } else if (req.query.edad) {
      const check = await pool.query('SELECT * FROM clientes WHERE edad=$1', [parseInt(req.query.edad)]);
      if (check.rowCount > 1) return res.status(400).json({ ok: false, mensaje: 'Refinar criterio: hay más de uno' });
      q = { text: 'DELETE FROM clientes WHERE edad=$1', values: [parseInt(req.query.edad)] };
      msg = 'Eliminado por edad';
    } else {
      return res.status(400).json({ ok: false, mensaje: 'Debe especificar criterio de borrado' });
    }

    const result = await pool.query(q);
    if (result.rowCount === 0) return res.status(404).json({ ok: false, mensaje: 'No se encontró cliente' });
    res.json({ ok: true, rowCount: result.rowCount, mensaje: msg });
  } catch (err) {
    res.status(500).json({ ok: false, mensaje: err.message });
  }
});

// Inicia el servidor
app.listen(3002, () => console.log('Servidor corriendo en http://localhost:3002'));

