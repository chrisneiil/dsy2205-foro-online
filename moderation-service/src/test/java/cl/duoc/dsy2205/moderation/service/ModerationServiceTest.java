package cl.duoc.dsy2205.moderation.service;

import cl.duoc.dsy2205.moderation.model.*;
import cl.duoc.dsy2205.moderation.repository.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ModerationServiceTest {
    @Mock ForumTopicRepository topics;
    @Mock ForumCommentRepository comments;
    ModerationService service;
    ForumTopic topic;
    ForumComment comment;

    @BeforeEach
    void setup() throws Exception {
        service = new ModerationService(topics,comments);
        ForumCategory category = entity(ForumCategory.class);
        set(category,"id",2L);
        set(category,"name","Java");
        ForumUser author=entity(ForumUser.class);
        set(author,"id",3L);
        set(author,"displayName","Ana");
        topic=entity(ForumTopic.class);
        set(topic,"id",4L);
        set(topic,"title","Tema");
        set(topic,"body","Contenido");
        set(topic,"status","ACTIVE");
        set(topic,"author",author);
        set(topic,"category",category);
        set(topic,"createdAt",LocalDateTime.now());
        set(topic,"updatedAt",LocalDateTime.now());
        comment=entity(ForumComment.class);
        set(comment,"id",5L);
        set(comment,"body","Respuesta");
        set(comment,"status","ACTIVE");
        set(comment,"topic",topic);
        set(comment,"author",author);
        set(comment,"createdAt",LocalDateTime.now());
    }

    @Test
    void listsVisibleAndHiddenContentForModeration() {
        topic.hide();
        comment.hide();
        when(topics.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(topic));
        when(comments.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(comment));
        when(comments.countByTopic_IdAndStatus(4L,"ACTIVE")).thenReturn(2L);
        assertThat(service.topics().get(0).status()).isEqualTo("HIDDEN");
        assertThat(service.topics().get(0).replies()).isEqualTo(2L);
        assertThat(service.comments().get(0).status()).isEqualTo("HIDDEN");
        assertThat(service.comments().get(0).author()).isEqualTo("Ana");
    }

    @Test
    void hidesAndRestoresTopicAndComment() {
        when(topics.findById(4L)).thenReturn(Optional.of(topic));
        when(topics.save(topic)).thenReturn(topic);
        when(comments.findById(5L)).thenReturn(Optional.of(comment));
        assertThat(service.hideTopic(4L).status()).isEqualTo("HIDDEN");
        assertThat(service.restoreTopic(4L).status()).isEqualTo("ACTIVE");
        service.hideComment(5L);
        assertThat(comment.getStatus()).isEqualTo("HIDDEN");
        service.restoreComment(5L);
        assertThat(comment.getStatus()).isEqualTo("ACTIVE");
        verify(topics,times(2)).save(topic);
        verify(comments,times(2)).save(comment);
    }

    @Test
    void returnsNotFoundForEachMissingOperation() {
        assertThatThrownBy(() -> service.hideTopic(99L)).isInstanceOfSatisfying(ResponseStatusException.class,
            e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> service.restoreTopic(99L)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.hideComment(99L)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.restoreComment(99L)).isInstanceOf(ResponseStatusException.class);
        verify(topics,never()).save(any());
        verify(comments,never()).save(any());
    }

    private static <T> T entity(Class<T> type) throws Exception {
        var ctor=type.getDeclaredConstructor();
        ctor.setAccessible(true);
        return ctor.newInstance();
    }

    private static void set(Object object,String field,Object value) {
        ReflectionTestUtils.setField(object,field,value);
    }
}
