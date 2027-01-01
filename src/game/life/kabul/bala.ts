/** Tea on the court of Bagh-e Bala palace, at the wall over the west of the city. Where it stands and looks is set by the palace (landmarks/bala). */
import { TeaPlace } from './tea';
export class BalaTea extends TeaPlace {
  protected get words(): [string][] {
    return [['Sit. From here you see half of Kabul.'], ['Look west, that is where the sun goes down.'], ['Back for the view? Or for the tea?']];
  }
}
