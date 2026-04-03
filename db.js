const mysql = require('mysql2');
const bcrypt = require('bcryptjs');

// Create a connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'esp32_backend',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Initialize database schema
const promisePool = pool.promise();

async function initDB() {
  try {
    // Create Users Table
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('admin', 'operation', 'customer') NOT NULL
      )
    `);

    // Create Areas Table
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS areas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create User-Areas Table (many-to-many)
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS user_areas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        area_id INT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (area_id) REFERENCES areas(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_area (user_id, area_id)
      )
    `);

    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS devices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        device_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255),
        ip_address VARCHAR(45),
        user_id INT,
        area_id INT,
        button1_state BOOLEAN DEFAULT 0,
        button2_state BOOLEAN DEFAULT 0,
        button3_state BOOLEAN DEFAULT 0,
        button4_state BOOLEAN DEFAULT 0,
        button5_state BOOLEAN DEFAULT 0,
        button6_state BOOLEAN DEFAULT 0,
        relay1_state BOOLEAN DEFAULT 0,
        relay2_state BOOLEAN DEFAULT 0,
        temperature FLOAT DEFAULT 0,
        last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (area_id) REFERENCES areas(id) ON DELETE SET NULL
      )
    `);

    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN ip_address VARCHAR(45)`);
    } catch(e) {}

    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN button3_state BOOLEAN DEFAULT 0`);
    } catch(e) {}
    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN button4_state BOOLEAN DEFAULT 0`);
    } catch(e) {}
    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN button5_state BOOLEAN DEFAULT 0`);
    } catch(e) {}
    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN button6_state BOOLEAN DEFAULT 0`);
    } catch(e) {}
    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN relay1_state BOOLEAN DEFAULT 0`);
    } catch(e) {}
    try {
      await promisePool.query(`ALTER TABLE devices ADD COLUMN relay2_state BOOLEAN DEFAULT 0`);
    } catch(e) {}

    // Seed admin user if it doesn't exist
    const [adminRows] = await promisePool.query("SELECT * FROM users WHERE username = 'admin'");
    if (adminRows.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('admin123', salt);
      await promisePool.query(
        "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
        ['admin', hashedPassword, 'admin']
      );
      console.log('Admin user seeded. (Username: admin, Password: admin123)');
    }

    // Seed operation user
    const [opRows] = await promisePool.query("SELECT * FROM users WHERE username = 'operator'");
    if (opRows.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('op123456', salt);
      await promisePool.query(
        "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
        ['operator', hashedPassword, 'operation']
      );
      console.log('Operation user seeded. (Username: operator, Password: op123456)');
    }

    // Seed customer user
    const [custRows] = await promisePool.query("SELECT * FROM users WHERE username = 'customer'");
    if (custRows.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('cust123456', salt);
      await promisePool.query(
        "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
        ['customer', hashedPassword, 'customer']
      );
      console.log('Customer user seeded. (Username: customer, Password: cust123456)');
    }

    // Seed areas
    const [areaRows] = await promisePool.query("SELECT * FROM areas");
    if (areaRows.length === 0) {
      await promisePool.query("INSERT INTO areas (name, description) VALUES ('Factory Floor', 'Main production area'), ('Warehouse', 'Storage and logistics'), ('Office', 'Administrative offices')");
      console.log('Areas seeded.');
    }

    // Assign operator to Factory Floor area
    const [opUser] = await promisePool.query("SELECT id FROM users WHERE username = 'operator'");
    const [area1] = await promisePool.query("SELECT id FROM areas WHERE name = 'Factory Floor'");
    if (opUser.length > 0 && area1.length > 0) {
      const [existing] = await promisePool.query("SELECT * FROM user_areas WHERE user_id = ? AND area_id = ?", [opUser[0].id, area1[0].id]);
      if (existing.length === 0) {
        await promisePool.query("INSERT INTO user_areas (user_id, area_id) VALUES (?, ?)", [opUser[0].id, area1[0].id]);
      }
    }

    // Assign customer to Factory Floor area
    const [custUser] = await promisePool.query("SELECT id FROM users WHERE username = 'customer'");
    if (custUser.length > 0 && area1.length > 0) {
      const [existing] = await promisePool.query("SELECT * FROM user_areas WHERE user_id = ? AND area_id = ?", [custUser[0].id, area1[0].id]);
      if (existing.length === 0) {
        await promisePool.query("INSERT INTO user_areas (user_id, area_id) VALUES (?, ?)", [custUser[0].id, area1[0].id]);
      }
    }

    // Seed dummy devices
    const [devRows] = await promisePool.query("SELECT * FROM devices");
    if (devRows.length === 0) {
      const [custId] = await promisePool.query("SELECT id FROM users WHERE username = 'customer'");
      const userId = custId.length > 0 ? custId[0].id : null;
      const areaId = area1.length > 0 ? area1[0].id : null;

      await promisePool.query(`
        INSERT INTO devices (device_id, name, ip_address, user_id, area_id, button1_state, button2_state, button3_state, button4_state, button5_state, button6_state, relay1_state, relay2_state, temperature, last_seen)
        VALUES
        ('ESP_001', 'Production Line 1', '192.168.1.101', ?, ?, 1, 0, 1, 0, 0, 1, 1, 0, 24.5, NOW()),
        ('ESP_002', 'Production Line 2', '192.168.1.102', ?, ?, 0, 1, 0, 1, 1, 0, 0, 1, 26.2, NOW()),
        ('ESP_003', 'Warehouse Monitor', '192.168.1.103', NULL, (SELECT id FROM areas WHERE name = 'Warehouse' LIMIT 1), 1, 1, 0, 0, 0, 0, 1, 1, 22.0, NOW())
      `, [userId, areaId, userId, areaId]);

      console.log('Dummy devices seeded.');
    }
    
    console.log('Connected to MySQL and initialized tables.');
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    if (err.code === 'ER_BAD_DB_ERROR') {
      console.error('\n--> IMPORTANT: The database does not exist. Please create it using: CREATE DATABASE esp32_backend;\n');
    }
  }
}

initDB();

module.exports = pool;
