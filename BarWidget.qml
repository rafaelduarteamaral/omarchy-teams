import QtQuick
import Quickshell
import qs.Commons
import qs.Ui

BarWidget {
  id: root
  moduleName: "rafaelduarteamaral.teams"
  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight
  Translations { id: strings; directory: Qt.resolvedUrl("i18n") }
  WidgetButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: "Teams"
    tooltipText: strings.t("open")
    onPressed: function(mouseButton) {
      Quickshell.execDetached(["electron43", decodeURIComponent(Qt.resolvedUrl("main.js").toString().slice(7))])
    }
  }
}
