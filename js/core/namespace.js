(() => {
  "use strict";

  const modules = Object.create(null);
  window.KineticCentrifuge = Object.freeze({
    register(name, module) {
      if (Object.prototype.hasOwnProperty.call(modules, name)) {
        throw new Error(`Kinetic Centrifuge module already registered: ${name}`);
      }
      modules[name] = module;
    },
    require(name) {
      if (!Object.prototype.hasOwnProperty.call(modules, name)) {
        throw new Error(`Kinetic Centrifuge module is unavailable: ${name}`);
      }
      return modules[name];
    }
  });
})();
