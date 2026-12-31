Pod::Spec.new do |s|
  s.name           = 'LyricsTranslator'
  s.version        = '1.0.0'
  s.summary        = 'On-device lyrics translation'
  s.description    = 'Translates lyrics with the Translation framework of iOS'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Newer than the oldest iOS the app runs on, so they load only where they exist.
  s.weak_frameworks = 'Translation', '_Translation_SwiftUI'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
