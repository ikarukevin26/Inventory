const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');
const fetch = require('node-fetch');
const sharp = require('sharp');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Connect to local MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'root',
  database: 'therealmaluho',
  port: 3306
});

db.connect(err => {
  if (err) {
    console.error('Database connection failed:', err);
    return;
  }
  console.log('Connected to therealmaluho database on localhost!');
});

// helper to convert any external image to sRGB base64
async function convertImageUrlToSRGB(imageUrl) {
  if (!imageUrl) return null;
  try {
  const res = await fetch(imageUrl);
  if (!res.ok) throw new Error('Image fetch failed');
  const buffer = await res.buffer();
  const converted = await sharp(buffer)
    .flatten({ background: { r: 255, g: 255, b: 255 } }) // remove alpha
    .toColorspace('srgb') // ensure sRGB
    .png()                 // convert to PNG to avoid CMYK issues
    .toBuffer();
  return `data:image/png;base64,${converted.toString('base64')}`;
} catch (err) {
  console.error('Image conversion failed', err);
  return imageUrl; // fallback to original url if conversion fails
}
}

// GET all items
app.get('/items', (req, res) => {
  db.query('SELECT * FROM inventory', (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// POST new item
app.post('/items', async (req, res) => {
  try {
    let {
      Barcode, Apparel, Brand, ItemName, Size, Quantity,
      Itemcost, Note, Date, Itemrank, Material, Hardware,
      Stamp, auction, ItemcostYen, Color, Image
    } = req.body;

    Image = await convertImageUrlToSRGB(Image);

    const sql = `INSERT INTO inventory 
      (Barcode, Apparel, Brand, ItemName, Size, Quantity, Itemcost, Note, Date, Itemrank, Material, Hardware, Stamp, auction, ItemcostYen, Color, Image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [Barcode, Apparel, Brand, ItemName, Size, Quantity,
      Itemcost, Note, Date, Itemrank, Material, Hardware,
      Stamp, auction, ItemcostYen, Color, Image];

    db.query(sql, values, (err, results) => {
      if (err) return res.status(500).send(err);
      res.json({ Inventoryid: results.insertId, ...req.body, Image });
    });
  } catch (err) {
    console.error(err);
    res.status(500).send(err);
  }
});

// PUT update item by Inventoryid
app.put('/items/:id', async (req, res) => {
  const id = req.params.id;
  try {
    let {
      Barcode, Apparel, Brand, ItemName, Size, Quantity,
      Itemcost, Note, Date, Itemrank, Material, Hardware,
      Stamp, auction, ItemcostYen, Color, Image
    } = req.body;

    Image = await convertImageUrlToSRGB(Image);

    const sql = `UPDATE inventory SET
      Barcode=?, Apparel=?, Brand=?, ItemName=?, Size=?, Quantity=?, 
      Itemcost=?, Note=?, Date=?, Itemrank=?, Material=?, Hardware=?, 
      Stamp=?, auction=?, ItemcostYen=?, Color=?, Image=?
      WHERE Inventoryid=?`;

    const values = [Barcode, Apparel, Brand, ItemName, Size, Quantity,
      Itemcost, Note, Date, Itemrank, Material, Hardware,
      Stamp, auction, ItemcostYen, Color, Image, id];

    db.query(sql, values, (err, results) => {
      if (err) return res.status(500).send(err);
      res.json({ success: true, Inventoryid: id, ...req.body, Image });
    });
  } catch (err) {
    console.error(err);
    res.status(500).send(err);
  }
});

// DELETE item by Inventoryid
app.delete('/items/:id', (req, res) => {
  const id = req.params.id;
  db.query('DELETE FROM inventory WHERE Inventoryid=?', [id], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json({ success: true });
  });
});

// --- IMAGE PROXY ENDPOINT ---
app.get('/proxy-image', async (req, res) => {
  const imageUrl = req.query.url;
  if (!imageUrl) return res.status(400).send('No URL provided');
  try {
    const resFetch = await fetch(imageUrl);
    if (!resFetch.ok) throw new Error('Failed to fetch image');
    const buffer = await resFetch.buffer();

    // convert to sRGB using sharp
    const converted = await sharp(buffer)
      .toColorspace('srgb')
      .jpeg()
      .toBuffer();

    res.set('Content-Type', 'image/jpeg');
    res.send(converted);
  } catch (err) {
    console.error('Proxy image error:', err);
    res.status(500).send('Failed to load image');
  }
});

// Start server
app.listen(3000, () => console.log('Inventory backend running on http://localhost:3000'));