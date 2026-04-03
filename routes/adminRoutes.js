const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const router = express.Router();

router.use(authMiddleware, adminMiddleware);

// Get all users (without passwords)
router.get('/users', (req, res) => {
  db.query('SELECT id, username, role FROM users', [], (err, results) => {
    if (err) return res.status(500).json({ message: 'Error retrieving users' });
    res.json(results);
  });
});

// Create operation or customer user
router.post('/users', async (req, res) => {
  const { username, password, role } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  if (!['operation', 'customer'].includes(role)) {
    return res.status(400).json({ message: 'Role must be operation or customer' });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    db.query(
      `INSERT INTO users (username, password, role) VALUES (?, ?, ?)`,
      [username, hashedPassword, role],
      function (err, results) {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Username already exists' });
          }
          return res.status(500).json({ message: 'Server error', error: err.message });
        }
        res.status(201).json({ message: 'User created successfully', userId: results.insertId });
      }
    );
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user (change password or role)
router.put('/users/:userId', async (req, res) => {
  const { userId } = req.params;
  const { password, role } = req.body;

  if (!password && !role) {
    return res.status(400).json({ message: 'Password or role is required' });
  }

  if (role && !['operation', 'customer'].includes(role)) {
    return res.status(400).json({ message: 'Role must be operation or customer' });
  }

  try {
    if (password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      
      db.query(
        `UPDATE users SET password = ? WHERE id = ? AND role != 'admin'`,
        [hashedPassword, userId],
        function (err, results) {
          if (err) return res.status(500).json({ message: 'Error updating user', error: err.message });
          if (results.affectedRows === 0) return res.status(404).json({ message: 'User not found or cannot update admin' });
          res.json({ message: 'Password updated successfully' });
        }
      );
    } else {
      db.query(
        `UPDATE users SET role = ? WHERE id = ? AND role != 'admin'`,
        [role, userId],
        function (err, results) {
          if (err) return res.status(500).json({ message: 'Error updating user', error: err.message });
          if (results.affectedRows === 0) return res.status(404).json({ message: 'User not found or cannot update admin' });
          res.json({ message: 'Role updated successfully' });
        }
      );
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete user
router.delete('/users/:userId', (req, res) => {
  const { userId } = req.params;

  db.query(
    `DELETE FROM users WHERE id = ? AND role != 'admin'`,
    [userId],
    function (err, results) {
      if (err) return res.status(500).json({ message: 'Error deleting user', error: err.message });
      if (results.affectedRows === 0) return res.status(404).json({ message: 'User not found or cannot delete admin' });
      res.json({ message: 'User deleted successfully' });
    }
  );
});

// Get all devices
router.get('/devices', (req, res) => {
  const query = `
    SELECT d.id, d.device_id, d.name, d.button1_state, d.button2_state, d.temperature, d.last_seen, u.username as owner, a.name as area_name
    FROM devices d
    LEFT JOIN users u ON d.user_id = u.id
    LEFT JOIN areas a ON d.area_id = a.id
  `;
  db.query(query, [], (err, results) => {
    if (err) return res.status(500).json({ message: 'Error retrieving devices', error: err.message });
    const mapped = results.map(row => ({
      ...row,
      button1_state: !!row.button1_state,
      button2_state: !!row.button2_state,
      button3_state: !!row.button3_state,
      button4_state: !!row.button4_state,
      button5_state: !!row.button5_state,
      button6_state: !!row.button6_state,
      relay1_state: !!row.relay1_state,
      relay2_state: !!row.relay2_state
    }));
    res.json(mapped);
  });
});

// Register a new ESP32 and assign it to a user
router.post('/devices', (req, res) => {
  const { device_id, name, user_id, area_id } = req.body;

  if (!device_id) {
    return res.status(400).json({ message: 'device_id is required' });
  }

  db.query(
    `INSERT INTO devices (device_id, name, user_id, area_id) VALUES (?, ?, ?, ?)`,
    [device_id, name, user_id || null, area_id || null],
    function (err, results) {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(400).json({ message: 'Device ID already exists' });
        }
        return res.status(500).json({ message: 'Server error', error: err.message });
      }
      res.status(201).json({ message: 'Device registered successfully', id: results.insertId });
    }
  );
});

// Update a device
router.put('/devices/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  const { name, user_id, area_id } = req.body;

  db.query(
    `UPDATE devices SET name = ?, user_id = ?, area_id = ? WHERE device_id = ?`,
    [name, user_id, area_id, deviceId],
    function (err, results) {
      if (err) return res.status(500).json({ message: 'Error updating device', error: err.message });
      if (results.affectedRows === 0) return res.status(404).json({ message: 'Device not found' });
      res.json({ message: 'Device updated successfully' });
    }
  );
});

// Area Management

// Get all areas
router.get('/areas', (req, res) => {
  db.query(`SELECT * FROM areas`, [], (err, results) => {
    if (err) return res.status(500).json({ message: 'Error retrieving areas' });
    res.json(results);
  });
});

// Create a new area
router.post('/areas', (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ message: 'Area name is required' });
  }

  db.query(
    `INSERT INTO areas (name, description) VALUES (?, ?)`,
    [name, description || null],
    function (err, results) {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(400).json({ message: 'Area name already exists' });
        }
        return res.status(500).json({ message: 'Server error', error: err.message });
      }
      res.status(201).json({ message: 'Area created successfully', areaId: results.insertId });
    }
  );
});

// Update an area
router.put('/areas/:areaId', (req, res) => {
  const { areaId } = req.params;
  const { name, description } = req.body;

  db.query(
    `UPDATE areas SET name = ?, description = ? WHERE id = ?`,
    [name, description, areaId],
    function (err, results) {
      if (err) return res.status(500).json({ message: 'Error updating area', error: err.message });
      if (results.affectedRows === 0) return res.status(404).json({ message: 'Area not found' });
      res.json({ message: 'Area updated successfully' });
    }
  );
});

// Delete an area
router.delete('/areas/:areaId', (req, res) => {
  const { areaId } = req.params;

  db.query(`DELETE FROM areas WHERE id = ?`, [areaId], function (err, results) {
    if (err) return res.status(500).json({ message: 'Error deleting area', error: err.message });
    if (results.affectedRows === 0) return res.status(404).json({ message: 'Area not found' });
    res.json({ message: 'Area deleted successfully' });
  });
});

// Get area owners
router.get('/areas/:areaId/owners', (req, res) => {
  const { areaId } = req.params;

  db.query(
    `SELECT u.id, u.username, u.role FROM users u
     JOIN user_areas ua ON u.id = ua.user_id
     WHERE ua.area_id = ?`,
    [areaId],
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Error retrieving owners' });
      res.json(results);
    }
  );
});

// Assign owner to area
router.post('/areas/:areaId/owners', (req, res) => {
  const { areaId } = req.params;
  const { user_id } = req.body;

  if (!user_id) {
    return res.status(400).json({ message: 'user_id is required' });
  }

  db.query(
    `INSERT IGNORE INTO user_areas (user_id, area_id) VALUES (?, ?)`,
    [user_id, areaId],
    function (err, results) {
      if (err) return res.status(500).json({ message: 'Error assigning owner', error: err.message });
      res.status(201).json({ message: 'Owner assigned to area successfully' });
    }
  );
});

// Remove owner from area
router.delete('/areas/:areaId/owners/:userId', (req, res) => {
  const { areaId, userId } = req.params;

  db.query(
    `DELETE FROM user_areas WHERE user_id = ? AND area_id = ?`,
    [userId, areaId],
    function (err, results) {
      if (err) return res.status(500).json({ message: 'Error removing owner', error: err.message });
      res.json({ message: 'Owner removed from area successfully' });
    }
  );
});

module.exports = router;
