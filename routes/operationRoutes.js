const express = require('express');
const db = require('../db');
const { authMiddleware, operationMiddleware } = require('../middleware/auth');
const router = express.Router();

router.use(authMiddleware, operationMiddleware);

router.get('/areas', (req, res) => {
  if (req.user.role === 'admin') {
    db.query(`SELECT * FROM areas`, [], (err, results) => {
      if (err) return res.status(500).json({ message: 'Error retrieving areas' });
      res.json(results);
    });
  } else {
    db.query(
      `SELECT a.* FROM areas a
       JOIN user_areas ua ON a.id = ua.area_id
       WHERE ua.user_id = ?`,
      [req.user.id],
      (err, results) => {
        if (err) return res.status(500).json({ message: 'Error retrieving areas' });
        res.json(results);
      }
    );
  }
});

router.get('/areas/:areaId/devices', (req, res) => {
  const { areaId } = req.params;

  if (req.user.role === 'admin') {
    db.query(
      `SELECT d.*, u.username as owner FROM devices d
       LEFT JOIN users u ON d.user_id = u.id
       WHERE d.area_id = ?`,
      [areaId],
      (err, results) => {
        if (err) return res.status(500).json({ message: 'Error retrieving devices' });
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
      }
    );
  } else {
    db.query(
      `SELECT a.id as area_id FROM areas a
       JOIN user_areas ua ON a.id = ua.area_id
       WHERE ua.user_id = ? AND a.id = ?`,
      [req.user.id, areaId],
      (err, areaResults) => {
        if (err || areaResults.length === 0) {
          return res.status(403).json({ message: 'Access denied to this area' });
        }

        db.query(
          `SELECT d.*, u.username as owner FROM devices d
           LEFT JOIN users u ON d.user_id = u.id
           WHERE d.area_id = ?`,
          [areaId],
          (err, results) => {
            if (err) return res.status(500).json({ message: 'Error retrieving devices' });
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
          }
        );
      }
    );
  }
});

router.get('/areas/:areaId/owners', (req, res) => {
  const { areaId } = req.params;

  if (req.user.role === 'admin') {
    db.query(
      `SELECT u.id, u.username FROM users u
       JOIN user_areas ua ON u.id = ua.user_id
       WHERE ua.area_id = ?`,
      [areaId],
      (err, results) => {
        if (err) return res.status(500).json({ message: 'Error retrieving owners' });
        res.json(results);
      }
    );
  } else {
    db.query(
      `SELECT a.id as area_id FROM areas a
       JOIN user_areas ua ON a.id = ua.area_id
       WHERE ua.user_id = ? AND a.id = ?`,
      [req.user.id, areaId],
      (err, areaResults) => {
        if (err || areaResults.length === 0) {
          return res.status(403).json({ message: 'Access denied to this area' });
        }

        db.query(
          `SELECT u.id, u.username FROM users u
           JOIN user_areas ua ON u.id = ua.user_id
           WHERE ua.area_id = ?`,
          [areaId],
          (err, results) => {
            if (err) return res.status(500).json({ message: 'Error retrieving owners' });
            res.json(results);
          }
        );
      }
    );
  }
});

// Register a new ESP32 device with IP address and assign to area
router.post('/register-device', (req, res) => {
  const { deviceId, name, ipAddress, areaId } = req.body;

  if (!deviceId || !ipAddress) {
    return res.status(400).json({ message: 'deviceId and ipAddress are required' });
  }

  if (!areaId) {
    return res.status(400).json({ message: 'areaId is required' });
  }

  db.query(
    `SELECT id FROM areas a
     JOIN user_areas ua ON a.id = ua.area_id
     WHERE ua.user_id = ? AND a.id = ?`,
    [req.user.id, areaId],
    (err, areaResults) => {
      if (err || areaResults.length === 0) {
        return res.status(403).json({ message: 'Access denied to this area' });
      }
      db.query(
        `INSERT INTO devices (device_id, name, ip_address, area_id) VALUES (?, ?, ?, ?)`,
        [deviceId, name || deviceId, ipAddress, areaId],
        function (insertErr, results) {
          if (insertErr) {
            if (insertErr.code === 'ER_DUP_ENTRY') {
              return res.status(400).json({ message: 'Device ID already exists' });
            }
            return res.status(500).json({ message: 'Server error', error: insertErr.message });
          }
          res.status(201).json({ message: 'Device registered successfully', id: results.insertId });
        }
      );
    }
  );
});

// Register a new ESP32 device with IP address and assign to area
router.post('/register-device', (req, res) => {
  const { deviceId, name, ipAddress, areaId } = req.body;

  if (!deviceId || !ipAddress) {
    return res.status(400).json({ message: 'deviceId and ipAddress are required' });
  }

  if (!areaId) {
    return res.status(400).json({ message: 'areaId is required' });
  }

  db.query(
    `SELECT id FROM areas a
     JOIN user_areas ua ON a.id = ua.area_id
     WHERE ua.user_id = ? AND a.id = ?`,
    [req.user.id, areaId],
    (err, areaResults) => {
      if (err || areaResults.length === 0) {
        return res.status(403).json({ message: 'Access denied to this area' });
      }
      db.query(
        `INSERT INTO devices (device_id, name, ip_address, area_id) VALUES (?, ?, ?, ?)`,
        [deviceId, name || deviceId, ipAddress, areaId],
        function (insertErr, results) {
          if (insertErr) {
            if (insertErr.code === 'ER_DUP_ENTRY') {
              return res.status(400).json({ message: 'Device ID already exists' });
            }
            return res.status(500).json({ message: 'Server error', error: insertErr.message });
          }
          res.status(201).json({ message: 'Device registered successfully', id: results.insertId });
        }
      );
    }
  );
});

// Reading endpoints - Operation can read button states
router.get('/reading_1/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT button1_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ reading_1: !!results[0].button1_state });
  });
});

router.get('/reading_2/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT button2_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ reading_2: !!results[0].button2_state });
  });
});

router.get('/reading_3/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT button3_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ reading_3: !!results[0].button3_state });
  });
});

router.get('/reading_4/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT button4_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ reading_4: !!results[0].button4_state });
  });
});

router.get('/reading_5/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT button5_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ reading_5: !!results[0].button5_state });
  });
});

router.get('/reading_6/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT button6_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ reading_6: !!results[0].button6_state });
  });
});

router.get('/temperature/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  db.query(`SELECT temperature FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });
    res.json({ temperature: results[0].temperature });
  });
});

// Action endpoints - Operation can control relays
router.post('/action_1/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  const { state } = req.body;
  if (typeof state !== 'boolean') {
    return res.status(400).json({ message: 'Invalid payload. Expecting { "state": true|false }' });
  }
  db.query(`UPDATE devices SET relay1_state = ?, last_seen = CURRENT_TIMESTAMP WHERE device_id = ?`, [state, deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.affectedRows === 0) return res.status(404).json({ message: 'Device not found' });

    const io = req.app.get('io');
    io.to(`device:${deviceId}`).to('all-devices').emit('device-update', {
      deviceId,
      relay1: state
    });

    res.json({ message: 'Relay 1 toggled', relay1_state: state });
  });
});

router.post('/action_2/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  const { state } = req.body;
  if (typeof state !== 'boolean') {
    return res.status(400).json({ message: 'Invalid payload. Expecting { "state": true|false }' });
  }
  db.query(`UPDATE devices SET relay2_state = ?, last_seen = CURRENT_TIMESTAMP WHERE device_id = ?`, [state, deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.affectedRows === 0) return res.status(404).json({ message: 'Device not found' });

    const io = req.app.get('io');
    io.to(`device:${deviceId}`).to('all-devices').emit('device-update', {
      deviceId,
      relay2: state
    });

    res.json({ message: 'Relay 2 toggled', relay2_state: state });
  });
});

module.exports = router;
