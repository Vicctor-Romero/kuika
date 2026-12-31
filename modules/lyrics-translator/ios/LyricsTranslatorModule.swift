import ExpoModulesCore
import NaturalLanguage
import SwiftUI
import Translation
import UIKit

/// Translates lyrics on the device with Apple's Translation framework (iOS 18 or later).
/// The first time a language is used, iOS itself asks to download it.
public class LyricsTranslatorModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LyricsTranslator")

    Constant("isSupported") { () -> Bool in
      if #available(iOS 18.0, *) {
        return true
      }
      return false
    }

    // The language the text is written in ("en", "ja"...), or null when it is not clear.
    Function("detectLanguage") { (text: String) -> String? in
      return NLLanguageRecognizer.dominantLanguage(for: text)?.rawValue
    }

    // "installed", "supported" (needs a download first) or "unsupported".
    AsyncFunction("status") { (source: String, target: String) async -> String in
      guard #available(iOS 18.0, *) else {
        return "unsupported"
      }
      let status = await LanguageAvailability().status(
        from: Locale.Language(identifier: source),
        to: Locale.Language(identifier: target)
      )
      switch status {
      case .installed: return "installed"
      case .supported: return "supported"
      default: return "unsupported"
      }
    }

    // One translation per line, in the same order. Blank lines come back blank.
    AsyncFunction("translate") { (lines: [String], source: String, target: String, promise: Promise) in
      guard #available(iOS 18.0, *) else {
        promise.reject("ERR_TRANSLATION_UNSUPPORTED", "Translation needs iOS 18 or later")
        return
      }
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_VIEW_CONTROLLER", "No screen to translate from")
        return
      }
      MainActor.assumeIsolated {
        TranslationHost.run(lines: lines, source: source, target: target, in: presenter) { result in
          switch result {
          case .success(let translated): promise.resolve(translated)
          case .failure(let error): promise.reject("ERR_TRANSLATION", error.localizedDescription)
          }
        }
      }
    }.runOnQueue(.main)
  }
}

/// Apple only hands out a session that can download languages to a SwiftUI view, so an
/// invisible one is attached to the current screen while the lines are translated.
@available(iOS 18.0, *)
private struct TranslationHost: View {
  let lines: [String]
  let configuration: TranslationSession.Configuration
  let done: (Result<[String], Error>) -> Void

  var body: some View {
    Color.clear
      .translationTask(configuration) { session in
        do {
          let requests = lines.enumerated().compactMap { index, line in
            line.trimmingCharacters(in: .whitespaces).isEmpty
              ? nil
              : TranslationSession.Request(sourceText: line, clientIdentifier: String(index))
          }
          var translated = [String](repeating: "", count: lines.count)
          if !requests.isEmpty {
            for response in try await session.translations(from: requests) {
              if let index = response.clientIdentifier.flatMap(Int.init), translated.indices.contains(index) {
                translated[index] = response.targetText
              }
            }
          }
          done(.success(translated))
        } catch {
          done(.failure(error))
        }
      }
      // The screen was closed before the translation could finish.
      .onDisappear { done(.failure(CancellationError())) }
  }

  @MainActor
  static func run(
    lines: [String],
    source: String,
    target: String,
    in presenter: UIViewController,
    completion: @escaping (Result<[String], Error>) -> Void
  ) {
    var controller: UIViewController?
    var finished = false
    let view = TranslationHost(
      lines: lines,
      configuration: TranslationSession.Configuration(
        source: Locale.Language(identifier: source),
        target: Locale.Language(identifier: target)
      )
    ) { result in
      DispatchQueue.main.async {
        guard !finished else {
          return
        }
        finished = true
        completion(result)
        controller?.willMove(toParent: nil)
        controller?.view.removeFromSuperview()
        controller?.removeFromParent()
        controller = nil
      }
    }
    let host = UIHostingController(rootView: view)
    controller = host
    host.view.backgroundColor = .clear
    host.view.isUserInteractionEnabled = false
    host.view.frame = CGRect(x: 0, y: 0, width: 1, height: 1)
    presenter.addChild(host)
    presenter.view.addSubview(host.view)
    host.didMove(toParent: presenter)
  }
}
