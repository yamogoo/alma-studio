import type {Component} from 'vue';
import DashedCircle from 'alma-icons/vue/icons/DashedCircleOutline300';
import ArrowDown from 'alma-icons/vue/icons/ArrowDownOutline500';
import Cross from 'alma-icons/vue/icons/CrossOutline400';
import Eye from 'alma-icons/vue/icons/EyeOutline300';
import EyeOff from 'alma-icons/vue/icons/EyeOffOutline300';
import Check from 'alma-icons/vue/icons/CheckOutline300';
import Heart from 'alma-icons/vue/icons/HeartOutline300';
import Plus from 'alma-icons/vue/icons/PlusOutline300';
import Search from 'alma-icons/vue/icons/SearchOutline300';
import Settings from 'alma-icons/vue/icons/SettingsOutline300';
/** Explicit bundled AlmaIcons subset; never substitute missing glyphs with an unrelated asset. */
export const WORKBENCH_GLYPHS:{id:string;label:string;weight:string;appearance:string;component:Component}[]=[
 {id:'dashedCircle',label:'Dashed circle',weight:'300',appearance:'outline',component:DashedCircle},
 {id:'arrowDown',label:'Arrow down',weight:'500',appearance:'outline',component:ArrowDown},
 {id:'cross',label:'Cross',weight:'400',appearance:'outline',component:Cross},
 {id:'eye',label:'Eye',weight:'300',appearance:'outline',component:Eye},
 {id:'eyeOff',label:'Eye off',weight:'300',appearance:'outline',component:EyeOff},
 {id:'check',label:'Check',weight:'300',appearance:'outline',component:Check},
 {id:'heart',label:'Heart',weight:'300',appearance:'outline',component:Heart},
 {id:'plus',label:'Plus',weight:'300',appearance:'outline',component:Plus},
 {id:'search',label:'Search',weight:'300',appearance:'outline',component:Search},
 {id:'settings',label:'Settings',weight:'300',appearance:'outline',component:Settings},
];
