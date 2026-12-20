import Settings from '../models/Settings.js';
import { updateSettingsSchema } from '../validators/settingsValidator.js';

async function upsertWorkspace(update) {
  try {
    return await Settings.findOneAndUpdate(
      { key: 'workspace' },
      update,
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (err) {
    // Handle rare concurrent first-insert duplicate-key race cleanly
    if (err.code === 11000) {
      return Settings.findOne({ key: 'workspace' });
    }
    throw err;
  }
}

/**
 * GET /api/settings
 */
export async function getSettings(_req, res, next) {
  try {
    const settings = await upsertWorkspace({
      $setOnInsert: { key: 'workspace', monthlyBudget: 0, budgetCurrency: 'USD' },
    });
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/settings
 */
export async function updateSettings(req, res, next) {
  try {
    const payload = updateSettingsSchema.parse(req.body);
    const updated = await upsertWorkspace({ $set: payload });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
}
