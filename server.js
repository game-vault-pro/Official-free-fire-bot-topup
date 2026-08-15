const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cookieSession = require("cookie-session");

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "4253";
const SESSION_SECRET =
  process.env.SESSION_SECRET || "replace-this-with-a-long-secret";

const dataDir = path.join(ROOT, "data");
const uploadDir = path.join(dataDir, "receipts");
const ordersFile = path.join(dataDir, "orders.json");

fs.mkdirSync(uploadDir, { recursive: true });

if (!fs.existsSync(ordersFile)) {
  fs.writeFileSync(ordersFile, "[]");
}

const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowed =
      /^image\//.test(file.mimetype) ||
      file.mimetype === "application/pdf";

    cb(
      allowed
        ? null
        : new Error("Only images or PDF receipts are allowed"),
      allowed
    );
  }
});

app.use(express.json());

app.use(
  cookieSession({
    name: "owner_session",
    keys: [SESSION_SECRET],
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  })
);

app.use(express.static(path.join(ROOT, "public")));

const readOrders = () => {
  try {
    return JSON.parse(fs.readFileSync(ordersFile, "utf8"));
  } catch {
    return [];
  }
};

const writeOrders = (orders) => {
  fs.writeFileSync(
    ordersFile,
    JSON.stringify(orders, null, 2)
  );
};

const auth = (req, res, next) => {
  if (req.session && req.session.owner === true) {
    return next();
  }

  return res.status(401).json({
    error: "Owner session expired"
  });
};

/* CUSTOMER: CREATE ORDER */
app.post(
  "/api/orders",
  upload.single("receipt"),
  (req, res) => {
    try {
      const playerId = String(
        req.body.playerId || ""
      ).trim();

      const diamonds = Number(req.body.diamonds);
      const amount = Number(req.body.amount);

      if (
        !/^\d{5,15}$/.test(playerId) ||
        !diamonds ||
        !amount ||
        !req.file
      ) {
        return res.status(400).json({
          error: "Player ID and receipt are required"
        });
      }

      const reference =
        "FF" +
        Date.now().toString().slice(-8) +
        crypto
          .randomBytes(2)
          .toString("hex")
          .toUpperCase();

      const order = {
        reference,
        playerId,
        diamonds,
        amount,
        status: "PROCESSING",
        receiptName: req.file.originalname,
        receiptFile: req.file.filename,
        createdAt: new Date().toISOString()
      };

      const orders = readOrders();
      orders.push(order);
      writeOrders(orders);

      res.json({
        reference,
        status: order.status
      });
    } catch (error) {
      res.status(500).json({
        error: "Could not create order"
      });
    }
  }
);

/* CUSTOMER: CHECK ORDER */
app.get(
  "/api/orders/:reference",
  (req, res) => {
    const order = readOrders().find(
      x => x.reference === req.params.reference
    );

    if (!order) {
      return res.status(404).json({
        error: "Not found"
      });
    }

    res.json({
      reference: order.reference,
      status: order.status,
      playerId: order.playerId,
      diamonds: order.diamonds,
      amount: order.amount
    });
  }
);

/* OWNER LOGIN */
app.post(
  "/api/admin/login",
  (req, res) => {
    const password = req.body?.password;

    if (
      typeof password !== "string" ||
      password !== ADMIN_PASSWORD
    ) {
      return res.status(401).json({
        error: "Incorrect password"
      });
    }

    req.session = {
      owner: true,
      loginTime: Date.now()
    };

    res.json({
      ok: true
    });
  }
);

/* OWNER: GET ORDERS */
app.get(
  "/api/admin/orders",
  auth,
  (req, res) => {
    res.json(readOrders());
  }
);

/* OWNER: UPDATE ORDER */
app.post(
  "/api/admin/orders/:reference",
  auth,
  (req, res) => {
    const status = req.body?.status;

    if (!["CONFIRMED", "REJECTED"].includes(status)) {
      return res.status(400).json({
        error: "Invalid status"
      });
    }

    const orders = readOrders();

    const order = orders.find(
      x => x.reference === req.params.reference
    );

    if (!order) {
      return res.status(404).json({
        error: "Not found"
      });
    }

    order.status = status;
    order.updatedAt = new Date().toISOString();

    writeOrders(orders);

    res.json({
      ok: true,
      status
    });
  }
);

/* OWNER: VIEW RECEIPT */
app.get(
  "/api/admin/receipt/:reference",
  auth,
  (req, res) => {
    const order = readOrders().find(
      x => x.reference === req.params.reference
    );

    if (!order || !order.receiptFile) {
      return res.status(404).end();
    }

    res.sendFile(
      path.join(uploadDir, order.receiptFile)
    );
  }
);

/* ERROR HANDLER */
app.use((err, req, res, next) => {
  console.error(err);

  res.status(400).json({
    error: err.message || "Request failed"
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
