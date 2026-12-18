import { DataTypes, QueryInterface } from 'sequelize';

export const migration002RefreshTokenFamily = {
  name: '002_refresh_token_family',
  async up({ context: queryInterface }: { context: QueryInterface }): Promise<void> {
    const desc = await queryInterface.describeTable('refresh_tokens');
    if (!desc.familyId) {
      await queryInterface.addColumn('refresh_tokens', 'familyId', {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: 'legacy',
      });
      await queryInterface.addIndex('refresh_tokens', ['familyId'], {
        name: 'idx_refresh_tokens_family',
      });
    }
  },

  async down({ context: queryInterface }: { context: QueryInterface }): Promise<void> {
    const desc = await queryInterface.describeTable('refresh_tokens');
    if (desc.familyId) {
      try {
        await queryInterface.removeIndex('refresh_tokens', 'idx_refresh_tokens_family');
      } catch {
        // Ignore if index already removed
      }
      await queryInterface.removeColumn('refresh_tokens', 'familyId');
    }
  },
};
