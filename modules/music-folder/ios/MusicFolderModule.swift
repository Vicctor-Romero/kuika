import AVFoundation
import CryptoKit
import ExpoModulesCore
import UIKit
import UniformTypeIdentifiers

private let bookmarkKey = "musicFolderBookmark"
private let audioExtensions: Set<String> = ["m4a", "mp3", "aac", "flac", "wav", "aif", "aiff", "caf"]

/// Reads music from a folder the user picks once in Files (iCloud Drive, another app's
/// folder, or On My iPhone). The folder is remembered with a security-scoped bookmark,
/// so the picker is not needed again after a relaunch.
public class MusicFolderModule: Module {
  private var root: URL?
  private var pickerDelegate: FolderPickerDelegate?

  public func definition() -> ModuleDefinition {
    Name("MusicFolder")

    // Opens the Files picker for a folder. Resolves with the folder's name, or null when canceled.
    AsyncFunction("pickFolder") { (promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_VIEW_CONTROLLER", "No screen to present the folder picker on")
        return
      }
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
      let delegate = FolderPickerDelegate { url in
        self.pickerDelegate = nil
        guard let url else {
          promise.resolve(nil)
          return
        }
        do {
          try self.adopt(url)
          promise.resolve(url.lastPathComponent)
        } catch {
          promise.reject("ERR_FOLDER_ACCESS", "Could not keep access to the folder: \(error.localizedDescription)")
        }
      }
      self.pickerDelegate = delegate
      picker.delegate = delegate
      picker.presentationController?.delegate = delegate
      presenter.present(picker, animated: true)
    }.runOnQueue(.main)

    // Opens the folder picked in an earlier launch. Returns its name, or null when there is none.
    Function("restoreFolder") { () -> String? in
      return self.restore()?.lastPathComponent
    }

    // Every audio file under the folder, with its tags. Files iCloud has not brought to
    // this device yet are listed with `downloaded: false` and their download is started.
    AsyncFunction("scan") { () async -> [[String: Any]] in
      guard let root = self.root ?? self.restore() else {
        return []
      }
      return await Self.scan(root).map(\.dictionary)
    }

    // The lyrics stored in the file's tags (LRC or plain words), or null.
    AsyncFunction("lyrics") { (uri: String) async -> String? in
      guard let url = URL(string: uri) else {
        return nil
      }
      return await Self.lyrics(of: AVURLAsset(url: url))
    }

    // The cover stored in the file's tags, written once to the cache. Resolves with its file URI, or null.
    AsyncFunction("artwork") { (uri: String) async -> String? in
      guard let url = URL(string: uri) else {
        return nil
      }
      return await Self.artwork(of: url)
    }
  }

  // MARK: - Folder access

  private func adopt(_ url: URL) throws {
    root?.stopAccessingSecurityScopedResource()
    _ = url.startAccessingSecurityScopedResource()
    let bookmark = try url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
    UserDefaults.standard.set(bookmark, forKey: bookmarkKey)
    root = url
  }

  private func restore() -> URL? {
    if let root {
      return root
    }
    #if targetEnvironment(simulator)
    // Simulator runs can adopt a folder on the Mac without the picker: launch once with
    // `-debugFolderPath <path>`. It is remembered like a picked folder.
    if let path = UserDefaults.standard.string(forKey: "debugFolderPath") {
      try? adopt(URL(fileURLWithPath: path, isDirectory: true))
      return root
    }
    #endif
    guard let bookmark = UserDefaults.standard.data(forKey: bookmarkKey) else {
      return nil
    }
    var stale = false
    guard let url = try? URL(resolvingBookmarkData: bookmark, options: [], relativeTo: nil, bookmarkDataIsStale: &stale) else {
      return nil
    }
    _ = url.startAccessingSecurityScopedResource()
    if stale, let fresh = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
      UserDefaults.standard.set(fresh, forKey: bookmarkKey)
    }
    root = url
    return url
  }

  // MARK: - Scan

  private struct TrackInfo: Sendable {
    let url: URL
    let folder: String
    let fileName: String
    let downloaded: Bool
    var title: String
    var artist = ""
    var album = ""
    var duration = 0.0

    var dictionary: [String: Any] {
      [
        "uri": url.absoluteString,
        "folder": folder,
        "fileName": fileName,
        "title": title,
        "artist": artist,
        "album": album,
        "duration": duration,
        "downloaded": downloaded
      ]
    }
  }

  private static func scan(_ root: URL) async -> [TrackInfo] {
    var tracks = files(under: root)
    // A few files at a time: enough to be quick, without opening hundreds at once.
    let batch = 8
    var start = 0
    while start < tracks.count {
      let end = min(start + batch, tracks.count)
      let slice = Array(tracks[start..<end])
      await withTaskGroup(of: (Int, TrackInfo).self) { group in
        for (offset, track) in slice.enumerated() {
          group.addTask { (start + offset, await tagged(track)) }
        }
        for await (index, track) in group {
          tracks[index] = track
        }
      }
      start = end
    }
    return tracks
  }

  private static func files(under root: URL) -> [TrackInfo] {
    let keys: [URLResourceKey] = [.isDirectoryKey, .isUbiquitousItemKey, .ubiquitousItemDownloadingStatusKey]
    guard let walker = FileManager.default.enumerator(at: root, includingPropertiesForKeys: keys, options: [.skipsPackageDescendants]) else {
      return []
    }
    let depth = root.standardizedFileURL.pathComponents.count
    var found: [TrackInfo] = []
    for case let url as URL in walker {
      let values = try? url.resourceValues(forKeys: Set(keys))
      var name = url.lastPathComponent
      if values?.isDirectory == true {
        if name.hasPrefix(".") {
          walker.skipDescendants()
        }
        continue
      }
      // Older iCloud placeholders are hidden files named ".<name>.icloud".
      var downloaded = true
      if name.hasPrefix("."), name.hasSuffix(".icloud") {
        name = String(name.dropFirst().dropLast(".icloud".count))
        downloaded = false
      } else if name.hasPrefix(".") {
        continue
      } else if values?.isUbiquitousItem == true, let status = values?.ubiquitousItemDownloadingStatus {
        downloaded = status != .notDownloaded
      }
      guard audioExtensions.contains((name as NSString).pathExtension.lowercased()) else {
        continue
      }
      if !downloaded {
        try? FileManager.default.startDownloadingUbiquitousItem(at: url)
      }
      let parents = url.standardizedFileURL.pathComponents.dropFirst(depth).dropLast()
      found.append(TrackInfo(
        url: url,
        folder: parents.joined(separator: "/"),
        fileName: name,
        downloaded: downloaded,
        title: (name as NSString).deletingPathExtension
      ))
    }
    return found.sorted { ($0.folder, $0.fileName) < ($1.folder, $1.fileName) }
  }

  private static func tagged(_ file: TrackInfo) async -> TrackInfo {
    guard file.downloaded else {
      return file
    }
    var track = file
    let asset = AVURLAsset(url: file.url)
    if let duration = try? await asset.load(.duration), duration.isNumeric {
      track.duration = duration.seconds
    }
    for item in (try? await asset.load(.commonMetadata)) ?? [] {
      guard let key = item.commonKey, let value = try? await item.load(.stringValue), !value.isEmpty else {
        continue
      }
      switch key {
      case .commonKeyTitle: track.title = value
      case .commonKeyArtist: track.artist = value
      case .commonKeyAlbumName: track.album = value
      default: break
      }
    }
    return track
  }

  // MARK: - Lyrics and artwork

  private static func lyrics(of asset: AVURLAsset) async -> String? {
    if let lyrics = try? await asset.load(.lyrics), !lyrics.isEmpty {
      return lyrics
    }
    // MP3 keeps them in an ID3 frame that the `lyrics` property does not always surface.
    let wanted: Set<AVMetadataIdentifier> = [.iTunesMetadataLyrics, .id3MetadataUnsynchronizedLyric]
    for item in (try? await asset.load(.metadata)) ?? [] {
      guard let identifier = item.identifier, wanted.contains(identifier) else {
        continue
      }
      if let value = try? await item.load(.stringValue), !value.isEmpty {
        return value
      }
    }
    return nil
  }

  private static func artwork(of url: URL) async -> String? {
    guard let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else {
      return nil
    }
    let folder = caches.appendingPathComponent("artwork", isDirectory: true)
    let digest = SHA256.hash(data: Data(url.path.utf8)).prefix(12).map { String(format: "%02x", $0) }.joined()
    let file = folder.appendingPathComponent("\(digest).img")
    if FileManager.default.fileExists(atPath: file.path) {
      return file.absoluteString
    }
    let asset = AVURLAsset(url: url)
    for item in (try? await asset.load(.commonMetadata)) ?? [] where item.commonKey == .commonKeyArtwork {
      guard let data = try? await item.load(.dataValue) else {
        continue
      }
      do {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try data.write(to: file, options: .atomic)
        return file.absoluteString
      } catch {
        return nil
      }
    }
    return nil
  }
}

private class FolderPickerDelegate: NSObject, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
  private var done: ((URL?) -> Void)?

  init(done: @escaping (URL?) -> Void) {
    self.done = done
  }

  private func finish(_ url: URL?) {
    let done = self.done
    self.done = nil
    done?(url)
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    finish(urls.first)
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    finish(nil)
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    finish(nil)
  }
}
