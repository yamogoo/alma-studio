import {cardStyles,componentStyles} from './starterStyles'
import type {ComponentCategory,ComponentDefinition,RecipeDefinition} from '../tokenArchitecture'
import type {RecipeCatalog} from '../recipeCatalog'

/** Original connected compiler contract for callers without an explicit catalog. */
export function starterCatalog(COMPONENT_ARCHETYPES:readonly string[]):RecipeCatalog {
  const definitions: Array<
    [string, ComponentCategory, string[], string[], string?]
  > = [
    ["button", "control", ["control"], ["surface"], "label"],
    ["input", "control", ["control", "field"], ["surface", "text"], "body"],
    ["icon", "primitive", ["icon"], []],
    [
      "slider",
      "control",
      ["control", "track", "thumb"],
      ["surface", "track", "thumb", "text"],
    ],
    [
      "progressbar",
      "composed",
      ["track"],
      ["track", "surface", "text"],
    ],
    [
      "segmentedControl",
      "composed",
      ["control", "item", "separator"],
      ["surface", "separator"],
      "label",
    ],
    [
      "menu",
      "composed",
      ["panel", "item", "separator", "icon"],
      ["panel", "surface", "text", "icon"],
      "body",
    ],
    [
      "select",
      "composed",
      ["control", "popover", "item", "icon"],
      ["surface", "popover", "text", "icon"],
      "body",
    ],
    [
      "tree",
      "composed",
      ["item", "indicator", "icon", "stack"],
      ["surface", "text", "icon"],
      "body",
    ],
    [
      "colorPicker",
      "composed",
      ["control", "track", "thumb", "panel", "popover"],
      ["surface", "panel", "popover"],
    ],
  ];
  const CONCRETE_COMPONENTS: ComponentDefinition[] = definitions.map(
    ([id, category, geometryArchetypes, appearanceOwners, typography]) => ({
      id,
      materialization:id==="button"?"contract":"slots",
      category,
      geometryArchetypes:geometryArchetypes.filter(owner=>(COMPONENT_ARCHETYPES as readonly string[]).includes(owner)),
      flatGeometry:geometryArchetypes.length===1,
      composition:Object.fromEntries(geometryArchetypes.filter(owner=>!["control","track","thumb","indicator","icon","separator"].includes(owner)).map(owner=>[owner,["field","stack","inline"].includes(owner)?"view/gap/size/sm":`theme/default/composed/${owner}`])),
      appearanceOwners,
      typography,
      recipe: id[0]!.toUpperCase() + id.slice(1),
    }),
  );
  // Anatomy and interaction state order come from the same declarations as the export.
  function visualRecipe(id:string) {
    const styles=componentStyles(id);
    const slots=Object.keys(styles.base);
    return {id,styles,slots,anatomy:slots,stateModel:styles.statePriority};
  }
  const recipeAria: Record<string,RecipeDefinition["aria"]> = {
    Button:{role:"button",properties:["disabled","aria-pressed when toggle semantics apply"]},
    Input:{properties:["accessible name","aria-describedby","aria-invalid when applicable"]},
    Icon:{properties:["aria-hidden for decorative icons","role=img and aria-label for meaningful icons"]},
    Slider:{role:"slider",properties:["aria-valuemin","aria-valuemax","aria-valuenow"]},
    Progressbar:{role:"progressbar",properties:["accessible name","aria-valuenow for determinate progress"]},
  };
  const RECIPES: RecipeDefinition[] = CONCRETE_COMPONENTS.map(component => ({
    ...visualRecipe(component.recipe),
    geometry: component.geometryArchetypes,
    composition: component.composition,
    appearance: component.appearanceOwners,
    typography: component.typography,
    aria: recipeAria[component.recipe],
    ...(component.id==="colorPicker"?{responsive:{wide:{minWidth:"560px"},narrow:{maxWidthExclusive:"560px"}}}:{}),
    behavior: ["Consumer owns markup, ARIA, input handling and state transitions."],
  }));
  RECIPES.push({
    ...visualRecipe("Group"),
    geometry: ["view"],
    appearance: [],
    behavior: ["Place default slot children directly in the root in source order."],
  });
  RECIPES.push({
    ...visualRecipe("SplitView"),
    geometry: ["view"],
    appearance: ["view"],
    behavior: ["Consumer owns responsive switching."],
    responsive: {
      desktop: { direction: "horizontal" },
      mobile: { direction: "vertical" },
    },
  });
  return {components:CONCRETE_COMPONENTS,recipes:RECIPES,controlStyles:componentStyles,surfaceStyles:cardStyles,materials:true,
    bindings:{
      Button:{control:'action',border:'button'},
      Input:{control:'field',border:'input'},
      Slider:{slots:[
        {slot:'track/background',source:'track/background'},
        {slot:'activeTrack/background',source:'surface/action/solid/background/default'},
        {slot:'thumb/background',source:'thumb/background'},
        {slot:'thumb/border',source:'thumb/border'},
        {slot:'label/foreground',source:'text/primary/foreground'},
      ]},
      Progressbar:{slots:[
        {slot:'track/background',source:'track/background'},
        {slot:'fill/background',source:'surface/action/solid/background/default'},
      ]},
      Menu:{itemSurface:true,selectionIntent:true},
      Select:{itemSurface:true,selectionIntent:true},
      Tree:{itemSurface:true,selectedSource:'theme/default/composed/tree/selected'},
      InteractiveCard:{interactiveSurface:true},
    },
  }
}
