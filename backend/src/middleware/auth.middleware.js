const jwt = require('jsonwebtoken');

exports.verificarToken = (req, res, next) => {
  const auth = req.headers.authorization;

  if (!auth) {
    return res.status(401).json({ message: 'Token requerido' });
  }

  const token = auth.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido' });
  }
};

exports.soloSuperAdmin = (req, res, next) => {
  if (req.user.rol !== 'superadmin') {
    return res.status(403).json({ message: 'Acceso denegado' });
  }
  next();
};

exports.soloLectura = (req, res, next) => {
  if (req.user.rol === 'monitor' || req.user.rol === 'admin' || req.user.rol === 'superadmin') {
    return next();
  }
  return res.status(403).json({ message: 'Acceso denegado' });
};
