import {
  BOARD_CONFIG_VERSION,
  mountBoard,
  normalizeBoardConfig,
  validateBoardConfig,
  type BoardConfig,
  type BoardInstance,
  type CharsColumnConfig,
  type ValidationResult,
} from 'flapemu';

const chars: CharsColumnConfig = {
  key: 'no',
  kind: 'chars',
  sourceField: 'train_no',
  unitCount: 5,
  charset: ' 0123456789',
};

// @ts-expect-error chars columns require unitCount and charset
const invalidChars: CharsColumnConfig = { key: 'bad', kind: 'chars', sourceField: 'x' };

const config: BoardConfig = {
  schema_version: 3,
  columns: [chars],
  presets: {},
  rows: [],
  ui: { rows: 4, boardBg: '#000' },
};

const validation: ValidationResult = validateBoardConfig(config);
const normalized: BoardConfig = normalizeBoardConfig(config);
const version: 3 = BOARD_CONFIG_VERSION;
const instance: BoardInstance = mountBoard(document.createElement('div'), config);
void instance.updateBoard({}, []).then(() => instance.destroyBoard());

void [invalidChars, validation, normalized, version];
