import * as deepl from "deepl-node";
import type { ITranslate } from "./translate.interface.js";

import { Util } from "./util.js";

const supportedLanguages = [
  "AR",
  "BG",
  "CS",
  "DA",
  "DE",
  "EL",
  "EN",
  "EN-GB",
  "EN-US",
  "EN",
  "ES",
  "ET",
  "FI",
  "FR",
  "HU",
  "ID",
  "IT",
  "JA",
  "LT",
  "LV",
  "NB",
  "NL",
  "PL",
  "PT",
  "PT-PT",
  "PT-BR",
  "PT",
  "RO",
  "RU",
  "SK",
  "SL",
  "SV",
  "TR",
  "UK",
  "ZH",
];

export class DeepLTranslate implements ITranslate {
  private endpoint = "https://api.deepl.com";
  constructor(
    private subscriptionKey: string,
    private type: "free" | "pro",
  ) {
    if (this.type === "free") {
      this.endpoint = "https://api-free.deepl.com";
    }
  }
  isValidLocale(targetLocale: string): boolean {
    return supportedLanguages.includes(targetLocale.toUpperCase());
  }
  async translateText(
    text: string,
    sourceLocale: string,
    targetLocale: string,
  ): Promise<string> {
    let args: RegExpMatchArray | null;
    ({ args, text } = Util.replaceContextVariables(text));

    let result = "";

    // deepl-node 2.x renamed `Translator` to `DeepLClient`.
    const translator = new deepl.DeepLClient(this.subscriptionKey, {
      serverUrl: this.endpoint,
      minTimeout: 10000,
      maxRetries: 5,
    });
    const translation = await translator.translateText(
      text,
      sourceLocale as deepl.SourceLanguageCode,
      targetLocale as deepl.TargetLanguageCode,
    );

    result = translation.text;

    result = Util.replaceArgumentsWithNumbers(args, result);

    return result;
  }
}

// https://www.deepl.com/docs-api/translating-text/example/
