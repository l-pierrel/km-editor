// Enveloppe une route async : toute exception/rejet est transmise au middleware
// d'erreur d'Express au lieu de provoquer un "unhandled rejection" qui tue le process.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
