import type { AlmaIconName } from 'alma-icons/metadata';

export interface IconGroup {
  title: string;
  names: AlmaIconName[];
}

// Column and row order from Alma Icons lib, frame 3001:31859.
// A number reserves the height of an empty section in the reference.
export const iconColumns: (IconGroup | number)[][] = [
  [
    { title: 'Security', names: [
      'shield', 'shieldWarning', 'shieldChecked', 'shieldError', 'shieldLocked', 'shieldCode', 'warning',
      'passwordMasked', 'password', 'eye', 'eyeOff', 'passcode', 'fingerprint', 'lock', 'lockOpen', 'key',
      'keyScan', 'license',
    ] },
    { title: 'Space', names: [
      'rocket', 'UFO', 'planet', 'alien', 'stars', 'constellation',
    ] },
    { title: 'OS', names: [
      'os', 'macOS', 'android', 'ubuntu',
    ] },
    { title: 'Controls', names: [
      'zoomIn', 'zoomOut', 'refresh', 'reload', 'cross', 'crossSquare', 'crossCircle', 'check', 'checkSquared',
      'checkRounded', 'arrowBack', 'arrowForward', 'arrowTop', 'arrowBottom', 'arrowTopLeft', 'arrowTopRight',
      'arrowBottomLeft', 'arrowBottomRight', 'arrowLeft', 'arrowRight', 'arrowUp', 'arrowDown', 'arrowsVertical',
      'arrowsHorizontal', 'dashedCircle', 'dashedCircleDense', 'plus', 'plusSquare', 'plusCircle', 'minus',
      'minusSquare', 'minusCircle', 'ban', 'helpCircle', 'infoCircle', 'squarePlus', 'sliders', 'listBulleted',
      'dragHandleDots', 'dragHandleDotsHorizontal', 'dragHandleLines', 'dragHandleLinesHorizontal',
      'resizeCorner',
    ] },
    { title: 'Navbar', names: [
      'ellipsis', 'ellipsisVertical', 'menuTwoLines', 'menuThreeLines', 'menuStacked', 'menuGrid', 'power',
      'home', 'music', 'musicOff', 'musicNote', 'movie', 'radio', 'settings', 'heart', 'star', 'diamond',
      'diamondFlat', 'starHalf',
    ] },
    857,
    { title: 'Science', names: [
      'graduationCap', 'flaskCanonical',
    ] },
  ],
  [
    { title: 'Graphics', names: [
      'camera', 'cameraShutter', 'objectEdit', 'objectPositionBounds', 'objectPositionGrid', 'snapToGrid',
      'snapToGridAlt', 'crop', 'adjustContrast', 'shader', 'opacity', 'adjustBlur', 'adjustLevels',
      'adjustCurves', 'adjustSharpen', 'flipHorizontal', 'flipVertical', 'rotateClockwise',
      'rotateCounterClockwise', 'rotateRight', 'rotateLeft', 'pixelDensity', 'strokeWidth', 'cut', 'join', 'icon',
    ] },
    1,
    { title: 'Design System', names: [
      'component', 'booleanUnion', 'booleanSubtract', 'booleanIntersect', 'booleanExclude', 'booleanDivide',
      'alignLeft', 'alignCenter', 'alignRight', 'alignTop', 'alignMiddle', 'alignBottom', 'sendBackward',
      'bringForward', 'bringToFront', 'sendToBack', 'distributeBottom', 'distributeTop',
      'distributeVerticalCenter', 'distributeLeft', 'distributeRight', 'distributeHorizontalCenter',
      'spaceHorizontal', 'spaceVertical', 'insertBehind', 'insertAbove', 'insertInside', 'angle',
      'paddingHorizontal', 'paddingVertical', 'borderRadius', 'borderRadiusTopLeft', 'borderRadiusBottomLeft',
      'borderRadiusTopRight', 'borderRadiusBottomRight', 'borderAll', 'borderLeft', 'borderRight', 'borderTop',
      'borderBottom', 'mask',
    ] },
    { title: 'Layout', names: [
      'layout', 'splitscreen', 'splitscreenVertical', 'sidebarLeft', 'sidebarRight', 'sidebarLeftCollapse',
      'sidebarRightCollapse', 'tabs', 'dashboard', 'collapseAll', 'expandAll',
    ] },
    { title: 'View', names: [
      'fullscreenEnter', 'fullScreenLeave', 'fullScreenEnterAlt', 'fullScreenLeaveAlt', 'console', 'preview',
    ] },
    { title: 'Connection', names: [
      'wifi', 'wifiDisabled', 'wirelessConnection', 'wirelessConnectionDisabled', 'bluetooth',
      'bluetoothDisabled', 'cloudDisabled', 'cloudDownload', 'cloudUpload', 'usbDisabled', 'usb', 'rj45',
      'database', 'databaseServer', 'server', 'serverAlt', 'ip',
    ] },
  ],
  [
    { title: 'Media', names: [
      'mediaPlay', 'mdeiaPlay', 'mediaPause', 'mediaStop', 'mediaForvard', 'mediaReverse', 'mediaPrevious',
      'mediaNext', 'mediaEject', 'mediaRerun', 'mediaParallelRun', 'mic', 'micDisabled', 'micDetailed',
      'micDisabledDetailed', 'volumeOff', 'volumeLow', 'volumeMedium', 'volumeHigh', 'volumeMute', 'mediaShuffle',
      'mediaRepeat', 'chromecast', 'airPlay', 'mediaCaption',
    ] },
    { title: 'Sport', names: [
      'medal', 'trophy', 'basketball', 'football', 'volleyball', 'tennis',
    ] },
    { title: 'Software development', names: [
      'gitGraph', 'gitOrigin', 'gitFetch', 'gitPull', 'gitPush', 'gitFork', 'gitBranchPlus',
    ] },
    1001,
    { title: 'E-commerce', names: [
      'deliveryTruck', 'package', 'packageDetailed', 'gift', 'shoppingBag', 'barcodeScan', 'barcode',
      'currencyDollar', 'wallet', 'label', 'coupon', 'discount', 'creditCardAlt', 'creditCard',
      'creditCardRotated', 'shoppingCart',
    ] },
    { title: 'Drink', names: [
      'cupSmall', 'cupLarge', 'cupHot', 'paperCupSmall', 'paperCupMedium', 'paperCupLarge', 'paperCupSmallDouble',
      'paperCupMediumDouble', 'paperCupLargeDouble', 'coffeeBean', 'coffeeBeanAlt', 'grindSingle', 'grindDouble',
      'grindProcess', 'espressoCupSingle', 'espressoCupDouble', 'latteGlass',
    ] },
    { title: 'LCD-numbers', names: [
      'lcdDigit1', 'lcdDigit2', 'lcdDigit3', 'lcdDigit4', 'lcdDigit5', 'lcdDigit6', 'lcdDigit7', 'lcdDigit8',
      'lcdDigit9', 'lcdDigit0',
    ] },
    { title: 'Search', names: [
      'search', 'searchOff', 'filter', 'sort',
    ] },
    { title: 'Motion', names: [
      'motion', 'spinner',
    ] },
  ],
  [
    { title: 'Communication', names: [
      'phoneActive', 'phoneCallIncoming', 'phoneCallOutgoing', 'phoneDisabled', 'phoneCallEnd', 'phoneCalling',
      'videoCamera', 'videoCameraDisabled', 'chat', 'chatBubble', 'chatEmpty', 'chatMessage2', 'translate',
      'envelopeClosed', 'envelopeOpen', 'envelopeWithLetter', 'calendar', 'atSymbol', 'audioWave', 'bell',
      'bellDisabled',
    ] },
    { title: 'Device', names: [
      'tv', 'resolution4k', 'device', 'tablet', 'tabletHorizontal', 'tabletAlt', 'phone', 'phoneAlt', 'watch',
      'laptop', 'displayModule', 'computerMouse', 'printer', 'washingMachine', 'hairDryer', 'midiKeyboard',
      'chip', 'chipAlt', 'floppyDisk', 'flashCard', 'usbDrive', 'fluorescentLamp', 'fluorescentLampAngled',
      'lamp', 'fluorescentLampInverse', 'ovenLamp', 'airConditioner', 'airConditionerAlt', 'hotspot', 'router',
      'rounterAlt', 'headphones', 'earbud', 'earbudSingle', 'gamepad', 'webCamera', 'indoorCamera', 'ceilCamera',
      'blender', 'blenderAlt', 'toaster', 'electricity', 'electricityPowerRounded', 'wirelessElectricityPower',
      'electricityPlug', 'batteryChargingLevel1', 'batteryChargingLevel2', 'batteryChargingLevel3', 'eco',
    ] },
    1457,
    { title: 'Metrics', names: [
      'time', 'clockTick', 'timerStopwatch', 'hourglass', 'humidity', 'temperature', 'temperatureDetail',
      'pressure',
    ] },
    { title: 'Statistics', names: [
      'chartLine', 'chartLineCompact', 'chartBar',
    ] },
    { title: 'AI', names: [
      'aiChat', 'aiChatAlt', 'brainLevel3', 'brainLevel2', 'brainLevel1', 'brainLevel0', 'mcpServer',
    ] },
  ],
  [
    { title: 'File', names: [
      'download', 'upload', 'downloadCircle', 'uploadCircle', 'folderClosed', 'folderAdd', 'folderRemove',
      'folderOpen', 'file', 'fileAdd', 'fileRemove', 'openFile', 'files', 'document', 'documentCode',
      'documentNote', 'note', 'bookmark', 'library',
    ] },
    265,
    { title: 'Editing', names: [
      'copy', 'selectMultiple', 'clipboard', 'delete', 'deletePermanent', 'clear', 'erase', 'code', 'bug',
      'curlyBraces', 'curlyBracesEmpty', 'squareBrackets', 'squareBracketsEmpty', 'parenthases',
      'parenthasesEmpty', 'link', 'unlink', 'linkAlt', 'externalLink', 'clip', 'undoLegacy', 'redoLegacy', 'undo',
      'redo', 'table', 'textAlignLeft', 'textAlignCenter', 'textAlignRight', 'textAlignJustified',
      'textAlignThinLeft', 'textAlignThinCenter', 'textAlignThinRight', 'textAlignThinJustified',
      'textAlignBottom', 'textAlignTop', 'textAlignMiddle', 'textTransformUppercase', 'textTransformTitleCase',
      'textTransformCapitalize', 'textTransformLowercase', 'textBoundingBox', 'textBoundingBaseline',
      'matchWholeWord', 'textRename', 'rename', 'renameAlt', 'inputOTP', 'caret', 'textOverflowEllipsis', 'text',
      'textBold', 'textItalic', 'textUnderline', 'textStrikethrough', 'edit', 'pencil', 'brush', 'palette',
      'eyedropper', 'eyedropperAlt', 'colorPalette', 'canvas', 'bookEmpty', 'bookMarked', 'bookOpen', 'plugin',
      'variable', 'signature', 'hash',
    ] },
    { title: 'Measurement', names: [
      'dividers', 'rulerHorizontal', 'rulerDiagonal', 'dimensionHorizontal', 'dimensionVertical',
      'measureHorizontal', 'measureVertical', 'resizeHorizontal', 'resizeVertical', 'rangeStart', 'rangeEnd',
    ] },
    { title: 'Emotion', names: [
      'smile', 'sad', 'laugh',
    ] },
  ],
  [
    { title: 'Transport', names: [
      'airplaneTakeoff', 'airplaneLanding', 'airplane', 'anchor', 'boatFront', 'bicycle',
    ] },
    { title: 'Navigator', names: [
      'navigator', 'navigatorCircle', 'compass', 'cafe', 'fuelStation', 'searchLocation', 'checkin',
      'checkinGround', 'flagWaving', 'flag', 'flagPoint', 'map', 'route',
    ] },
    { title: 'Vehicle', names: [
      'steeringWheel', 'breakeSystem', 'parking', 'absSystem', 'reverseGear', 'parkingBrake',
      'frontWindshieldWipers', 'rearWasher', 'rearWindshieldWipers', 'frontDefrost', 'rearDefrost', 'turnSignal',
      'highBeam', 'lowBeam', 'frontFogLight', 'lampFailure', 'domeLight', 'hazardLights', 'hazardLightsAlt',
      'chargingSystem', 'serviceIndicator', 'fuelLevel', 'laneAssist', 'tirePressureWarning', 'engineTemperature',
      'automaticTransmission', 'vehicleSide', 'vehicleHood', 'vehicleHoodEnlargedView', 'vehicleTrunk',
      'vehicleTrunkEnlargedView', 'tractionControl', 'vehicleFrontView', 'tractorBeamEngagedView', 'speedLimiter',
      'oilPressure', 'airbag', 'seatbeltWarning', 'windowLock', 'fan',
    ] },
    { title: 'Keyboard', names: [
      'optionKey', 'controlKey', 'commandKey', 'shiftKey', 'capsLockKey', 'tabKey', 'backspaceKeyShort',
      'backspaceKey', 'returnKey', 'localeKey', 'keyboard',
    ] },
    1529,
    { title: 'Symbol', names: [
      'infinitySymbol', 'diameterSymbol', 'functionSymbol', 'piSymbol', 'paragraphSymbol', 'omegaSymbol',
      'arcMinute', 'almaSymbol',
    ] },
    { title: 'Shape', names: [
      'triangle', 'rhombus', 'square', 'circle', 'pentagon', 'hexagon', 'octagon', 'spiral',
    ] },
  ],
  [
    { title: 'Weather', names: [
      'weatherSun', 'weatherSunLightning', 'weatherMoonLightning', 'weatherMoonCloud', 'weatherSunCloud',
      'weatherMoonRain', 'weatherMoonRainWind', 'weatherMoonThunder', 'weatherSunRain', 'weatherSunRainWind',
      'weatherSunThunder', 'weatherCloud', 'weatherCloudLightning', 'weatherSunset', 'weatherSunrise', 'umbrella',
      'umbrellaRaining',
    ] },
    { title: 'Cooking', names: [
      'pour', 'steam', 'chickenLeg', 'burger', 'cheeseburger', 'hotdog', 'sausage',
    ] },
    { title: 'Animals', names: [
      'cow', 'cowFront', 'fish', 'shrimp', 'duck',
    ] },
    869,
    { title: 'Nature', names: [
      'waterDrop', 'waterDropDisabled', 'waterDropDetailes', 'hotWater', 'coldWater', 'waterDrops',
      'waterDropsInverse', 'sun', 'sunLevel1', 'sunLevel0', 'moon', 'moonLevel1', 'moonLevel0', 'snowflake',
      'snowflakeAlt', 'weatherWind', 'flame', 'flameInversed', 'flower',
    ] },
    { title: 'Account', names: [
      'userThumbnail', 'userThumbnailInverse', 'userAdd', 'userAddInverse', 'userRemove', 'userRemoveInverse',
      'login', 'logout',
    ] },
    { title: 'Thumbnails', names: [
      'imageThumbnail', 'imageThumbnailCircle',
    ] },
    { title: 'Gesture', names: [
      'tap', 'palmTouch', 'palmStop', 'cursor', 'cursorMove', 'cursorMoveY', 'cursorMoveX', 'target', 'targetAlt',
    ] },
    { title: 'Mascot', names: [
      'mascotYamogoo',
    ] },
    { title: 'Oven', names: [
      'ovenModeTopHeat', 'ovenModeTopHeatDouble', 'ovenModeTopHeatTriple', 'ovenModeTopHeatFan',
      'ovenModeTopHeatDoubleFan', 'ovenModeTopHeatTripleFan', 'ovenModeTopBottomHeat', 'ovenModeBottomHeat',
      'ovenModeTopHeatOnly', 'ovenModeTopHeatTripleBottomHeat', 'ovenModeTopHeatTripleTopHeat',
      'ovenModeTopHeatTripleBottomHeatWide', 'ovenModeGrill', 'ovenModeKeepWarm',
      'ovenModeTopHeatTripleConvection', 'ovenModeBottomHeatConvection', 'ovenModeConvection',
    ] },
  ],
];

export const iconGroups = iconColumns.flat().filter(group => typeof group !== 'number');
export const iconCount = iconGroups.reduce((total, group) => total + group.names.length, 0);
