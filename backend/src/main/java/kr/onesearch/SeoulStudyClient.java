package kr.onesearch;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import org.w3c.dom.Element;
import org.xml.sax.SAXException;
import org.xml.sax.helpers.DefaultHandler;

final class SeoulStudyClient {
    private final URI endpoint;
    private final String key;
    private final Duration timeout;

    SeoulStudyClient(URI endpoint, String key, Duration timeout) {
        this.endpoint = endpoint;
        this.key = key;
        this.timeout = timeout;
    }

    ProviderStudy.Observation find(Place origin, Place destination) {
        String query = "?ServiceKey=" + URLEncoder.encode(key, StandardCharsets.UTF_8)
                + "&startX=" + origin.lng() + "&startY=" + origin.lat()
                + "&endX=" + destination.lng() + "&endY=" + destination.lat();
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) URI.create(endpoint + query).toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setConnectTimeout(Math.toIntExact(timeout.toMillis()));
            connection.setReadTimeout(Math.toIntExact(timeout.toMillis()));
            long deadline = System.nanoTime() + timeout.toNanos();
            int code = connection.getResponseCode();
            if (code == 429) return ProviderStudy.Observation.failed(Status.RATE_LIMITED);
            if (code == 504 || code == 408) return ProviderStudy.Observation.failed(Status.UPSTREAM_TIMEOUT);
            if (code != 200) return ProviderStudy.Observation.failed(Status.UPSTREAM_ERROR);
            try (var in = connection.getInputStream()) {
                var body = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int bytes;
                while ((bytes = in.read(chunk)) != -1) {
                    if (System.nanoTime() - deadline >= 0) return ProviderStudy.Observation.failed(Status.UPSTREAM_TIMEOUT);
                    if (body.size() + bytes > 1024 * 1024) return ProviderStudy.Observation.failed(Status.UPSTREAM_ERROR);
                    body.write(chunk, 0, bytes);
                }
                return parse(body.toByteArray());
            }
        } catch (SocketTimeoutException e) {
            return ProviderStudy.Observation.failed(Status.UPSTREAM_TIMEOUT);
        } catch (IOException | SAXException | ParserConfigurationException e) {
            return ProviderStudy.Observation.failed(Status.UPSTREAM_ERROR);
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static ProviderStudy.Observation parse(byte[] body) throws ParserConfigurationException, SAXException, IOException {
        var factory = DocumentBuilderFactory.newInstance();
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        var parser = factory.newDocumentBuilder();
        parser.setErrorHandler(new DefaultHandler());
        var root = parser.parse(new ByteArrayInputStream(body)).getDocumentElement();
        if (!root.getTagName().equals("ServiceResult")) return ProviderStudy.Observation.failed(Status.UPSTREAM_ERROR);
        var header = child(root, "msgHeader");
        String code = content(header, "headerCd");
        if ("4".equals(code) || "7".equals(code)) return ProviderStudy.Observation.failed(Status.NO_ROUTE);
        var message = child(root, "msgBody");
        if (!"0".equals(code) || message == null) return ProviderStudy.Observation.failed(Status.UPSTREAM_ERROR);
        var metrics = new ArrayList<ProviderStudy.Metrics>();
        var items = children(message, "itemList");
        if (items.isEmpty()) return ProviderStudy.Observation.failed(Status.NO_ROUTE);
        for (var route : items) {
            var legs = children(route, "pathList");
            String raw = content(route, "time");
            // The provider does not specify the unit, so retain only its numeric reading.
            if (raw != null && !raw.matches("[0-9]{1,12}(\\.[0-9]{1,6})?")) raw = null;
            if (content(route, "distance") == null && raw == null && legs.isEmpty()) continue;
            metrics.add(new ProviderStudy.Metrics(null, raw, null, null, legs.isEmpty() ? null : legs.size(),
                    legs.stream().anyMatch(leg -> content(leg, "fname") != null),
                    legs.stream().anyMatch(leg -> content(leg, "tname") != null),
                    legs.stream().anyMatch(leg -> content(leg, "routeNm") != null)));
        }
        return new ProviderStudy.Observation(metrics.isEmpty() ? Status.UPSTREAM_ERROR : Status.OK, metrics);
    }

    private static List<Element> children(Element parent, String name) {
        var matches = new ArrayList<Element>();
        if (parent != null) {
            for (var node = parent.getFirstChild(); node != null; node = node.getNextSibling())
                if (node instanceof Element element && element.getTagName().equals(name)) matches.add(element);
        }
        return matches;
    }

    private static Element child(Element parent, String name) {
        var list = children(parent, name);
        return list.isEmpty() ? null : list.get(0);
    }

    private static String content(Element parent, String name) {
        var child = child(parent, name);
        if (child == null) return null;
        var text = child.getTextContent().strip();
        return text.isEmpty() ? null : text;
    }
}
